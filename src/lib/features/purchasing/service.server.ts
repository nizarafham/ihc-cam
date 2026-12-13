import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import type { CreatedDocument } from '#lib/server/document-number.ts';
import { ConflictError, NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { recordReceipt } from './receipt.server.ts';
import * as repository from './repository.server.ts';
import type { ReceiptInput, SupplierInput } from './schema.ts';

// ---- Pemasok

export async function listSuppliers(options: { activeOnly: boolean }) {
	return repository.listSuppliers(db, options);
}

export async function listSupplierPage(paging: Paging) {
	const [suppliers, total] = await Promise.all([
		repository.listSupplierPage(db, listWindow(paging)),
		repository.countSuppliers(db)
	]);
	return { suppliers, total };
}

function toSupplierValues(input: SupplierInput): repository.SupplierValues {
	return { name: input.name, phone: input.phone || null, address: input.address || null };
}

function rethrowDuplicateSupplier(cause: unknown): never {
	if (isDuplicateKeyError(cause)) {
		throw new ConflictError('Pemasok dengan nama ini sudah ada.', { cause });
	}
	throw cause;
}

export async function createSupplier(actor: Actor, input: SupplierInput, context: RequestContext) {
	const values = toSupplierValues(input);
	try {
		await db.transaction(async (tx) => {
			const supplierId = await repository.insertSupplier(tx, values, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.SUPPLIER_CREATED,
				entityType: AUDIT_ENTITY.SUPPLIER,
				entityId: String(supplierId),
				after: values
			});
		});
	} catch (cause) {
		rethrowDuplicateSupplier(cause);
	}
}

export async function updateSupplier(
	actor: Actor,
	supplierId: number,
	input: SupplierInput,
	context: RequestContext
) {
	const values = toSupplierValues(input);
	try {
		await db.transaction(async (tx) => {
			const before = await repository.findSupplierById(tx, supplierId);
			if (!before) throw new NotFoundError();
			await repository.updateSupplier(tx, supplierId, values, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.SUPPLIER_UPDATED,
				entityType: AUDIT_ENTITY.SUPPLIER,
				entityId: String(supplierId),
				before,
				after: values
			});
		});
	} catch (cause) {
		rethrowDuplicateSupplier(cause);
	}
}

export async function setSupplierActive(
	actor: Actor,
	supplierId: number,
	isActive: boolean,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const supplier = await repository.findSupplierById(tx, supplierId);
		if (!supplier) throw new NotFoundError();
		await repository.setSupplierActive(tx, supplierId, isActive, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.SUPPLIER_UPDATED,
			entityType: AUDIT_ENTITY.SUPPLIER,
			entityId: String(supplierId),
			before: { isActive: supplier.isActive },
			after: { isActive }
		});
	});
}

// ---- Penerimaan barang (D-50, D-71)

export async function listReceipts({ search, range, paging }: ListQuery & { search: string }) {
	const filter = { search, range };
	const [rows, total] = await Promise.all([
		repository.listReceipts(db, { ...filter, ...listWindow(paging) }),
		repository.countReceipts(db, filter)
	]);
	const quantities = await repository.sumReceiptQuantities(
		db,
		rows.map((row) => row.id)
	);
	const receipts = rows.map((row) => ({
		...row,
		quantities: quantities
			.filter((quantity) => quantity.receiptId === row.id)
			.map(({ unitName, qty }) => ({ unitName, qty }))
	}));
	return { receipts, total };
}

// Nomor di URL diubah ke id.
export async function findReceiptId(number: string): Promise<number> {
	const id = await repository.findReceiptIdByNumber(db, number);
	if (!id) throw new NotFoundError();
	return id;
}

export async function getReceipt(receiptId: number) {
	const [receipt, lines] = await Promise.all([
		repository.findReceiptById(db, receiptId),
		repository.listReceiptLines(db, receiptId)
	]);
	if (!receipt) throw new NotFoundError();
	return { receipt, lines };
}

// Penerimaan selalu masuk gudang CAM dan final setelah disimpan; koreksi lewat penyesuaian stok.
export async function createReceipt(actor: Actor, input: ReceiptInput): Promise<CreatedDocument> {
	return db.transaction((tx) => recordReceipt(tx, actor.userId, input));
}
