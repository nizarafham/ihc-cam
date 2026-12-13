import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, ITEM_TYPE, type ItemType } from './constants.ts';
import { photoVersion } from './photo.server.ts';
import * as repository from './repository.server.ts';
import type { ItemValues } from './repository.server.ts';
import type { ItemInput, ItemUnitInput } from './schema.ts';

// ---- Satuan

export async function listUnits(options: { activeOnly: boolean }) {
	return repository.listUnits(db, options);
}

export async function listUnitPage(paging: Paging) {
	const [units, total] = await Promise.all([
		repository.listUnitPage(db, listWindow(paging)),
		repository.countUnits(db)
	]);
	return { units, total };
}

export async function createUnit(actor: Actor, input: { name: string }, context: RequestContext) {
	try {
		await db.transaction(async (tx) => {
			const unitId = await repository.insertUnit(tx, input, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.UNIT_CREATED,
				entityType: AUDIT_ENTITY.UNIT,
				entityId: String(unitId),
				after: input
			});
		});
	} catch (cause) {
		if (isDuplicateKeyError(cause)) {
			throw new ConflictError('Satuan dengan nama ini sudah ada.', { cause });
		}
		throw cause;
	}
}

export async function setUnitActive(
	actor: Actor,
	unitId: number,
	isActive: boolean,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const unit = await repository.findUnitById(tx, unitId);
		if (!unit) throw new NotFoundError();
		await repository.setUnitActive(tx, unitId, isActive, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.UNIT_UPDATED,
			entityType: AUDIT_ENTITY.UNIT,
			entityId: String(unitId),
			before: { isActive: unit.isActive },
			after: { isActive }
		});
	});
}

// ---- Item

export async function listItems({
	paging,
	...filter
}: {
	search: string;
	itemType: ItemType | null;
	paging: Paging;
}) {
	const [rows, total] = await Promise.all([
		repository.listItems(db, { ...filter, ...listWindow(paging) }),
		repository.countItems(db, filter)
	]);
	const items = rows.map(({ photoCreatedAt, photoUpdatedAt, ...item }) => ({
		...item,
		photoVersion: photoVersion({ createdAt: photoCreatedAt, updatedAt: photoUpdatedAt })
	}));
	return { items, total };
}

export async function getItem(itemId: number) {
	const [item, itemUnits, hasTransactions, photo] = await Promise.all([
		repository.findItemById(db, itemId),
		repository.listItemUnits(db, [itemId]),
		repository.itemHasTransactions(db, itemId),
		repository.findPhotoMeta(db, itemId)
	]);
	if (!item) throw new NotFoundError();
	return { item, itemUnits, hasTransactions, photoVersion: photo ? photoVersion(photo) : null };
}

// Field yang tidak relevan untuk jenis item dikosongkan, string kosong disimpan sebagai NULL.
function toItemValues(input: ItemInput): ItemValues {
	const orNull = (value: string) => value || null;
	const isMedication = input.itemType === ITEM_TYPE.MEDICATION;
	return {
		itemType: input.itemType,
		code: input.code.toUpperCase(),
		name: input.name,
		genericName: isMedication ? orNull(input.genericName) : null,
		dosageForm: isMedication ? orNull(input.dosageForm) : null,
		strength: isMedication ? orNull(input.strength) : null,
		category: isMedication ? null : orNull(input.category),
		baseUnitId: input.baseUnitId,
		requiresBatch: input.requiresBatch
	};
}

async function requireActiveUnit(tx: Tx, unitId: number) {
	const unit = await repository.findUnitById(tx, unitId);
	if (!unit || !unit.isActive) throw new ValidationError('Satuan tidak ditemukan atau nonaktif.');
	return unit;
}

function rethrowDuplicateCode(cause: unknown): never {
	if (isDuplicateKeyError(cause)) {
		throw new ConflictError('Kode item sudah dipakai item lain.', { cause });
	}
	throw cause;
}

// Satuan dasar ikut dibuat sebagai satuan item dengan faktor 1, supaya semua input memakai item_units.
export async function createItem(
	actor: Actor,
	input: ItemInput,
	context: RequestContext
): Promise<number> {
	const values = toItemValues(input);
	try {
		return await db.transaction(async (tx) => {
			await requireActiveUnit(tx, values.baseUnitId);
			const itemId = await repository.insertItem(tx, values, actor.userId);
			await repository.insertItemUnit(
				tx,
				{ itemId, unitId: values.baseUnitId, factor: 1 },
				actor.userId
			);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.ITEM_CREATED,
				entityType: AUDIT_ENTITY.ITEM,
				entityId: String(itemId),
				after: values
			});
			return itemId;
		});
	} catch (cause) {
		return rethrowDuplicateCode(cause);
	}
}

// Satuan dasar dan wajib batch terkunci setelah item punya transaksi (D-47, D-48).
// Jika satuan dasar berganti sebelum itu, semua konversi lama dinonaktifkan karena faktornya tidak berlaku lagi.
export async function updateItem(
	actor: Actor,
	itemId: number,
	input: ItemInput,
	context: RequestContext
) {
	const values = toItemValues(input);
	try {
		await db.transaction(async (tx) => {
			const before = await repository.findItemById(tx, itemId);
			if (!before) throw new NotFoundError();
			const baseUnitChanged = before.baseUnitId !== values.baseUnitId;
			const lockedChanged = baseUnitChanged || before.requiresBatch !== values.requiresBatch;
			if (lockedChanged && (await repository.itemHasTransactions(tx, itemId))) {
				throw new ValidationError(
					'Satuan dasar dan wajib batch tidak bisa diubah karena item sudah punya transaksi.'
				);
			}
			if (baseUnitChanged) {
				await requireActiveUnit(tx, values.baseUnitId);
				await repository.deactivateUnitsOfItem(tx, itemId, actor.userId);
				await repository.insertItemUnit(
					tx,
					{ itemId, unitId: values.baseUnitId, factor: 1 },
					actor.userId
				);
			}
			await repository.updateItem(tx, itemId, values, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.ITEM_UPDATED,
				entityType: AUDIT_ENTITY.ITEM,
				entityId: String(itemId),
				before,
				after: values
			});
		});
	} catch (cause) {
		rethrowDuplicateCode(cause);
	}
}

export async function setItemActive(
	actor: Actor,
	itemId: number,
	isActive: boolean,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const item = await repository.findItemById(tx, itemId);
		if (!item) throw new NotFoundError();
		await repository.setItemActive(tx, itemId, isActive, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.ITEM_UPDATED,
			entityType: AUDIT_ENTITY.ITEM,
			entityId: String(itemId),
			before: { isActive: item.isActive },
			after: { isActive }
		});
	});
}

// Faktor tidak pernah diedit: perubahan = nonaktifkan yang lama lalu tambah yang baru (D-47).
export async function addItemUnit(
	actor: Actor,
	itemId: number,
	input: ItemUnitInput,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [item, itemUnits] = await Promise.all([
			repository.findItemById(tx, itemId),
			repository.listItemUnits(tx, [itemId])
		]);
		if (!item) throw new NotFoundError();
		const unit = await requireActiveUnit(tx, input.unitId);
		if (itemUnits.some((row) => row.isActive && row.unitId === input.unitId)) {
			throw new ValidationError(
				`Satuan ${unit.name} sudah aktif untuk item ini. Nonaktifkan dulu yang lama.`
			);
		}
		const itemUnitId = await repository.insertItemUnit(tx, { itemId, ...input }, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.ITEM_UNIT_ADDED,
			entityType: AUDIT_ENTITY.ITEM,
			entityId: String(itemId),
			after: { itemUnitId, unit: unit.name, factor: input.factor }
		});
	});
}

export async function deactivateItemUnit(
	actor: Actor,
	itemId: number,
	itemUnitId: number,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [itemUnit] = await repository.listItemUnitsByIds(tx, [itemUnitId]);
		if (!itemUnit || itemUnit.itemId !== itemId) throw new NotFoundError();
		if (itemUnit.factor === 1) {
			throw new ValidationError('Satuan dasar tidak bisa dinonaktifkan.');
		}
		await repository.setItemUnitActive(tx, itemUnitId, false, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.ITEM_UNIT_DEACTIVATED,
			entityType: AUDIT_ENTITY.ITEM,
			entityId: String(itemId),
			before: { itemUnitId, unit: itemUnit.unitName, factor: itemUnit.factor }
		});
	});
}

export type ItemOption = {
	id: number;
	code: string;
	name: string;
	requiresBatch: boolean;
	baseUnitName: string;
	units: { id: number; name: string; factor: number }[];
};

// Pilihan item untuk form transaksi: item aktif beserta satuan aktifnya.
export async function listItemOptions(): Promise<ItemOption[]> {
	const items = await repository.listActiveItems(db);
	const itemUnits = await repository.listItemUnits(
		db,
		items.map((item) => item.id)
	);
	const unitsByItem = new Map<number, ItemOption['units']>();
	for (const row of itemUnits) {
		if (!row.isActive) continue;
		const list = unitsByItem.get(row.itemId) ?? [];
		list.push({ id: row.id, name: row.unitName, factor: row.factor });
		unitsByItem.set(row.itemId, list);
	}
	return items.map((item) => ({
		id: item.id,
		code: item.code,
		name: item.name,
		requiresBatch: item.requiresBatch,
		baseUnitName: item.baseUnitName,
		units: unitsByItem.get(item.id) ?? []
	}));
}
