import { toCents } from '#lib/money.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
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

export async function getSupplier(supplierId: number) {
	const supplier = await repository.findSupplierById(db, supplierId);
	if (!supplier) throw new NotFoundError();
	return supplier;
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
			const supplierId = await repository.insertSupplier(tx, values);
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
			await repository.updateSupplier(tx, supplierId, values);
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
		await repository.setSupplierActive(tx, supplierId, isActive);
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

// ---- Penerimaan barang (D-49, D-50)

export async function listReceipts({ search, range, paging }: ListQuery & { search: string }) {
	const filter = { search, range };
	const [rows, total] = await Promise.all([
		repository.listReceipts(db, { ...filter, ...listWindow(paging) }),
		repository.countReceipts(db, filter)
	]);
	return { receipts: rows.map((row) => ({ ...row, totalCents: toCents(row.total) })), total };
}

export async function getReceipt(receiptId: number) {
	const [receipt, lines] = await Promise.all([
		repository.findReceiptById(db, receiptId),
		repository.listReceiptLines(db, receiptId)
	]);
	if (!receipt) throw new NotFoundError();
	const pricedLines = lines.map((line) => {
		const unitPriceCents = toCents(line.unitPrice);
		return { ...line, unitPriceCents, lineTotalCents: unitPriceCents * line.qty };
	});
	const totalCents = pricedLines.reduce((sum, line) => sum + line.lineTotalCents, 0);
	return { receipt, lines: pricedLines, totalCents };
}

// Penerimaan selalu masuk gudang CAM dan final setelah disimpan; koreksi lewat penyesuaian stok.
export async function createReceipt(actor: Actor, input: ReceiptInput): Promise<number> {
	try {
		return await db.transaction((tx) => recordReceipt(tx, actor.userId, input));
	} catch (cause) {
		if (isDuplicateKeyError(cause)) {
			throw new ConflictError('Nomor faktur ini sudah dicatat untuk pemasok yang sama.', { cause });
		}
		throw cause;
	}
}
