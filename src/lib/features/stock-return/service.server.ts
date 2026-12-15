import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { grantsForRoles } from '#lib/features/account/grants.ts';
import { listActiveUserIds } from '#lib/features/account/service.server.ts';
import { loadItems } from '#lib/features/catalog/lookup.server.ts';
import {
	LEDGER_TXN_TYPE,
	LOCATION_KIND,
	REFERENCE_TYPE
} from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import {
	findAccessibleLocation,
	locationCode,
	requireWarehouseId
} from '#lib/features/inventory/location.server.ts';
import { getLocationBatches, listLocations } from '#lib/features/inventory/service.server.ts';
import { listBatchesByIds } from '#lib/features/inventory/stock.server.ts';
import { returnReceived, returnSent } from '#lib/features/notification/messages.ts';
import { notify } from '#lib/features/notification/notify.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import {
	DOCUMENT_PREFIX,
	nextDocumentNumber,
	type CreatedDocument
} from '#lib/server/document-number.ts';
import {
	ConflictError,
	NotFoundError,
	OutOfScopeError,
	ValidationError
} from '#lib/server/errors.ts';
import {
	AUDIT_ACTION,
	AUDIT_ENTITY,
	canTransition,
	RECEIVER_ROLES,
	SENDER_ROLES,
	STOCK_RETURN_STATUS,
	type StockReturnStatus
} from './constants.ts';
import * as repository from './repository.server.ts';
import type { ReceiveReturnInput, StockReturnInput } from './schema.ts';

const hasAnyRole = (actor: Actor, roles: readonly Role[]) =>
	actor.grants.some((grant) => roles.includes(grant.role));

// Lokasi klinik tempat actor boleh mengirim retur (Perawat/Dokter dalam scope).
async function senderLocations(actor: Actor) {
	const grants = grantsForRoles(actor.grants, SENDER_ROLES);
	if (grants.length === 0) return [];
	const locations = await listLocations({ ...actor, grants });
	return locations.filter((location) => location.kind === LOCATION_KIND.CLINIC);
}

// Farmasi CAM melihat semua retur; klinik hanya retur dari klinik dalam scope-nya.
async function visibleLocationIds(actor: Actor): Promise<number[] | null> {
	if (hasAnyRole(actor, RECEIVER_ROLES)) return null;
	return (await senderLocations(actor)).map((location) => location.id);
}

export type ReturnListQuery = ListQuery & {
	status: StockReturnStatus | null;
	search: string;
	companyId: string | null;
};

export async function listReturns(
	actor: Actor,
	{ status, search, companyId, range, paging }: ReturnListQuery
) {
	const filter = {
		locationIds: await visibleLocationIds(actor),
		status,
		search,
		companyId,
		range
	};
	const [rows, total] = await Promise.all([
		repository.listReturns(db, { ...filter, ...listWindow(paging) }),
		repository.countReturns(db, filter)
	]);
	const quantities = await repository.sumReturnQuantities(
		db,
		rows.map((row) => row.id)
	);
	const returns = rows.map((row) => ({
		...row,
		quantities: quantities
			.filter((quantity) => quantity.returnId === row.id)
			.map(({ unitName, qty }) => ({ unitName, qty }))
	}));
	return { returns, total };
}

// Retur yang masih di jalan dan menunggu diterima Farmasi CAM (D-83).
export async function countReturnsToReceive(): Promise<number> {
	return repository.countByStatus(db, STOCK_RETURN_STATUS.SENT);
}

// Di luar scope dijawab 404 (ERR-17).
// Nomor di URL diubah ke id. Hak lihat tetap dicek getReturn.
export async function findReturnId(number: string): Promise<number> {
	const id = await repository.findReturnIdByNumber(db, number);
	if (!id) throw new NotFoundError();
	return id;
}

export async function getReturn(actor: Actor, returnId: number) {
	const [stockReturn, locationIds, lines] = await Promise.all([
		repository.findReturnById(db, returnId),
		visibleLocationIds(actor),
		repository.listReturnLines(db, returnId)
	]);
	if (!stockReturn) throw new NotFoundError();
	if (locationIds !== null && !locationIds.includes(stockReturn.locationId)) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.STOCK_RETURN,
			entityId: returnId,
			companyId: stockReturn.companyId
		});
	}
	return {
		stockReturn,
		lines,
		permissions: {
			canReceive:
				stockReturn.status === STOCK_RETURN_STATUS.SENT && hasAnyRole(actor, RECEIVER_ROLES)
		}
	};
}

// Klinik yang dipilih harus dalam scope; jika hanya punya satu klinik, langsung dipakai.
async function pickLocation<T extends { id: number }>(
	actor: Actor,
	locations: T[],
	locationId: number | undefined
) {
	if (locationId === undefined) return locations.length === 1 ? locations[0] : undefined;
	const location = locations.find((option) => option.id === locationId);
	if (location) return location;
	// Membedakan lokasi yang tidak ada dari milik perusahaan lain, yang percobaannya dicatat.
	await findAccessibleLocation(db, actor, locationId);
	throw new NotFoundError();
}

// Pilihan klinik dan stok bersaldo di klinik terpilih untuk form retur.
export async function getReturnContext(actor: Actor, locationId: number | undefined) {
	const locations = await senderLocations(actor);
	const location = await pickLocation(actor, locations, locationId);
	const batches = location ? await getLocationBatches(actor, location.id) : [];
	return { locations, location: location ?? null, batches };
}

// Stok klinik berkurang saat retur dikirim (D-56). Item nonaktif tetap boleh diretur.
export async function sendReturn(
	actor: Actor,
	input: StockReturnInput,
	context: RequestContext
): Promise<CreatedDocument> {
	const lines = input.lines.filter((line) => line.qty > 0);
	if (lines.length === 0) throw new ValidationError('Isi jumlah retur minimal satu batch.');
	const keys = new Set(lines.map((line) => `${line.itemId}:${line.batchId}`));
	if (keys.size !== lines.length) throw new ValidationError('Batch yang sama dipilih dua kali.');

	return db.transaction(async (tx) => {
		const location = await findAccessibleLocation(tx, actor, input.locationId);
		if (location.kind !== LOCATION_KIND.CLINIC || !location.companyId) {
			throw new ValidationError('Retur hanya dari lokasi IHC.');
		}
		const [items, batches] = await Promise.all([
			loadItems(
				tx,
				lines.map((line) => line.itemId)
			),
			listBatchesByIds(
				tx,
				lines.map((line) => line.batchId)
			)
		]);
		const batchById = new Map(batches.map((batch) => [batch.id, batch]));
		const invalid = lines.some(
			(line) => !items.has(line.itemId) || batchById.get(line.batchId)?.itemId !== line.itemId
		);
		if (invalid) throw new ValidationError('Ada item atau batch yang tidak valid.');

		const now = new Date();
		const number = await nextDocumentNumber(
			tx,
			DOCUMENT_PREFIX.STOCK_RETURN,
			locationCode(location),
			now
		);
		const returnId = await repository.insertReturn(tx, {
			number,
			locationId: location.id,
			status: STOCK_RETURN_STATUS.SENT,
			reason: input.reason,
			sentBy: actor.userId,
			sentAt: now
		});
		await repository.insertReturnLines(
			tx,
			lines.map((line) => ({
				returnId,
				itemId: line.itemId,
				batchId: line.batchId,
				qtySentBase: line.qty
			}))
		);
		// Jumlah melebihi saldo klinik ditolak postLedger (D-52).
		await postLedger(
			tx,
			lines.map((line) => ({
				locationId: location.id,
				itemId: line.itemId,
				batchId: line.batchId,
				qtyDelta: -line.qty,
				txnType: LEDGER_TXN_TYPE.RETURN_OUT,
				referenceType: REFERENCE_TYPE.STOCK_RETURN,
				referenceId: returnId,
				reason: input.reason,
				actorUserId: actor.userId
			}))
		);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.SENT,
			entityType: AUDIT_ENTITY.STOCK_RETURN,
			entityId: String(returnId),
			companyId: location.companyId,
			after: { number, reason: input.reason, lineCount: lines.length }
		});
		await notify(
			tx,
			actor,
			await listActiveUserIds(tx, { role: ROLE.CAM_PHARMACIST, companyId: null }),
			returnSent({ number, clinicName: location.clinicName ?? location.companyId })
		);
		return { id: returnId, number };
	});
}

// Gudang bertambah sebesar jumlah yang benar-benar diterima; selisihnya tercatat per baris (D-56).
export async function receiveReturn(
	actor: Actor,
	returnId: number,
	input: ReceiveReturnInput,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [stockReturn, lines, warehouseId] = await Promise.all([
			repository.findReturnById(tx, returnId),
			repository.listReturnLines(tx, returnId),
			requireWarehouseId(tx)
		]);
		if (!stockReturn) throw new NotFoundError();
		const from = stockReturn.status as StockReturnStatus;
		if (!canTransition(from, STOCK_RETURN_STATUS.RECEIVED)) {
			throw new ConflictError('Retur ini sudah diterima.');
		}

		const received = new Map(input.lines.map((line) => [line.lineId, line.qtyReceivedBase]));
		const rows = lines.map((line) => ({ ...line, qty: received.get(line.id) ?? -1 }));
		if (rows.some((row) => row.qty < 0 || row.qty > row.qtySentBase)) {
			throw new ValidationError('Jumlah diterima harus antara 0 dan jumlah yang dikirim.');
		}

		const changed = await repository.updateStatusIf(
			tx,
			returnId,
			from,
			STOCK_RETURN_STATUS.RECEIVED,
			{ receivedBy: actor.userId, receivedAt: new Date() }
		);
		if (changed === 0) throw new ConflictError('Retur ini sudah diterima.');
		await repository.setReceivedQuantities(
			tx,
			rows.map((row) => ({ id: row.id, qty: row.qty }))
		);
		await postLedger(
			tx,
			rows.map((row) => ({
				locationId: warehouseId,
				itemId: row.itemId,
				batchId: row.batchId,
				qtyDelta: row.qty,
				txnType: LEDGER_TXN_TYPE.RETURN_IN,
				referenceType: REFERENCE_TYPE.STOCK_RETURN,
				referenceId: returnId,
				reason: null,
				actorUserId: actor.userId
			}))
		);
		const shortfall = rows.reduce((sum, row) => sum + row.qtySentBase - row.qty, 0);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.RECEIVED,
			entityType: AUDIT_ENTITY.STOCK_RETURN,
			entityId: String(returnId),
			companyId: stockReturn.companyId,
			after: { shortfall }
		});
		await notify(tx, actor, [stockReturn.sentBy], returnReceived(stockReturn.number, shortfall));
	});
}
