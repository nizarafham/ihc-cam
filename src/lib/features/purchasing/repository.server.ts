import { and, asc, count, desc, eq, inArray, like, max, or, sql, type SQL } from 'drizzle-orm';
import type { DateRange, ListWindow } from '#lib/list-query.ts';
import { alias } from 'drizzle-orm/mysql-core';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { dateInRange } from '#lib/server/db/date-range.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	inventoryBatches,
	inventoryItems,
	itemUnits,
	purchaseReceiptLines,
	purchaseReceipts,
	suppliers,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';

// ---- Pemasok

const supplierColumns = {
	id: suppliers.id,
	name: suppliers.name,
	phone: suppliers.phone,
	address: suppliers.address,
	isActive: suppliers.isActive
};

export type SupplierValues = { name: string; phone: string | null; address: string | null };

export async function listSuppliers(db: DbOrTx, filter: { activeOnly: boolean }) {
	return db
		.select(supplierColumns)
		.from(suppliers)
		.where(filter.activeOnly ? eq(suppliers.isActive, true) : undefined)
		.orderBy(asc(suppliers.name));
}

const SUPPLIER_ORDER: SortOptions = { no: [[suppliers.name, asc]] };

export async function listSupplierPage(db: DbOrTx, { sort, limit, offset }: ListWindow) {
	return db
		.select(supplierColumns)
		.from(suppliers)
		.orderBy(...sortOrder(SUPPLIER_ORDER, sort))
		.limit(limit)
		.offset(offset);
}

export async function countSuppliers(db: DbOrTx) {
	const [row] = await db.select({ total: count() }).from(suppliers);
	return row?.total ?? 0;
}

export async function findSupplierById(db: DbOrTx, supplierId: number) {
	const [row] = await db
		.select(supplierColumns)
		.from(suppliers)
		.where(eq(suppliers.id, supplierId));
	return row;
}

export async function insertSupplier(db: DbOrTx, values: SupplierValues): Promise<number> {
	const [row] = await db.insert(suppliers).values(values).$returningId();
	if (!row) throw new Error('Insert suppliers tidak mengembalikan id');
	return row.id;
}

export async function updateSupplier(db: DbOrTx, supplierId: number, values: SupplierValues) {
	await db.update(suppliers).set(values).where(eq(suppliers.id, supplierId));
}

export async function setSupplierActive(db: DbOrTx, supplierId: number, isActive: boolean) {
	await db.update(suppliers).set({ isActive }).where(eq(suppliers.id, supplierId));
}

// ---- Penerimaan

export type ReceiptValues = {
	supplierId: number;
	invoiceNumber: string;
	receivedOn: string;
	note: string | null;
	createdBy: string;
};

export type ReceiptLineValues = {
	receiptId: number;
	itemId: number;
	batchId: number;
	itemUnitId: number;
	unitFactor: number;
	qty: number;
	qtyBase: number;
	unitPrice: string;
};

export async function insertReceipt(db: DbOrTx, values: ReceiptValues): Promise<number> {
	const [row] = await db.insert(purchaseReceipts).values(values).$returningId();
	if (!row) throw new Error('Insert purchase_receipts tidak mengembalikan id');
	return row.id;
}

export async function insertReceiptLines(db: DbOrTx, rows: ReceiptLineValues[]) {
	if (rows.length === 0) return;
	await db.insert(purchaseReceiptLines).values(rows);
}

export type ReceiptFilter = { search: string; range: DateRange };

function receiptCondition({ search, range }: ReceiptFilter): SQL | undefined {
	const pattern = containsPattern(search);
	return and(
		search
			? or(like(purchaseReceipts.invoiceNumber, pattern), like(suppliers.name, pattern))
			: undefined,
		dateInRange(purchaseReceipts.receivedOn, range)
	);
}

const RECEIPT_ORDER: SortOptions = {
	no: [
		[purchaseReceipts.receivedOn, desc],
		[purchaseReceipts.id, desc]
	],
	tanggal: [
		[purchaseReceipts.receivedOn, asc],
		[purchaseReceipts.id, asc]
	]
};

// Total dihitung di SQL dalam decimal, bukan float.
const receiptTotal = sql<string>`coalesce(sum(${purchaseReceiptLines.qty} * ${purchaseReceiptLines.unitPrice}), 0)`;

export async function listReceipts(db: DbOrTx, filter: ReceiptFilter & ListWindow) {
	return db
		.select({
			id: purchaseReceipts.id,
			invoiceNumber: purchaseReceipts.invoiceNumber,
			receivedOn: purchaseReceipts.receivedOn,
			supplierName: suppliers.name,
			lineCount: count(purchaseReceiptLines.id),
			total: receiptTotal
		})
		.from(purchaseReceipts)
		.innerJoin(suppliers, eq(suppliers.id, purchaseReceipts.supplierId))
		.leftJoin(purchaseReceiptLines, eq(purchaseReceiptLines.receiptId, purchaseReceipts.id))
		.where(receiptCondition(filter))
		.groupBy(purchaseReceipts.id, suppliers.name)
		.orderBy(...sortOrder(RECEIPT_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countReceipts(db: DbOrTx, filter: ReceiptFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(purchaseReceipts)
		.innerJoin(suppliers, eq(suppliers.id, purchaseReceipts.supplierId))
		.where(receiptCondition(filter));
	return row?.total ?? 0;
}

export async function findReceiptIdByInvoice(
	db: DbOrTx,
	supplierId: number,
	invoiceNumber: string
) {
	const [row] = await db
		.select({ id: purchaseReceipts.id })
		.from(purchaseReceipts)
		.where(
			and(
				eq(purchaseReceipts.supplierId, supplierId),
				eq(purchaseReceipts.invoiceNumber, invoiceNumber)
			)
		);
	return row?.id;
}

export async function findReceiptById(db: DbOrTx, receiptId: number) {
	const [row] = await db
		.select({
			id: purchaseReceipts.id,
			invoiceNumber: purchaseReceipts.invoiceNumber,
			receivedOn: purchaseReceipts.receivedOn,
			note: purchaseReceipts.note,
			createdAt: purchaseReceipts.createdAt,
			supplierName: suppliers.name,
			createdByName: user.name
		})
		.from(purchaseReceipts)
		.innerJoin(suppliers, eq(suppliers.id, purchaseReceipts.supplierId))
		.innerJoin(user, eq(user.id, purchaseReceipts.createdBy))
		.where(eq(purchaseReceipts.id, receiptId));
	return row;
}

const baseUnits = alias(units, 'base_units');

export async function listReceiptLines(db: DbOrTx, receiptId: number) {
	return db
		.select({
			id: purchaseReceiptLines.id,
			itemCode: inventoryItems.code,
			itemName: inventoryItems.name,
			baseUnitName: baseUnits.name,
			unitName: units.name,
			unitFactor: purchaseReceiptLines.unitFactor,
			qty: purchaseReceiptLines.qty,
			qtyBase: purchaseReceiptLines.qtyBase,
			unitPrice: purchaseReceiptLines.unitPrice,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn
		})
		.from(purchaseReceiptLines)
		.innerJoin(inventoryItems, eq(inventoryItems.id, purchaseReceiptLines.itemId))
		.innerJoin(itemUnits, eq(itemUnits.id, purchaseReceiptLines.itemUnitId))
		.innerJoin(units, eq(units.id, itemUnits.unitId))
		.innerJoin(baseUnits, eq(baseUnits.id, inventoryItems.baseUnitId))
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, purchaseReceiptLines.batchId))
		.where(eq(purchaseReceiptLines.receiptId, receiptId))
		.orderBy(asc(purchaseReceiptLines.id));
}

// Baris penerimaan paling baru untuk setiap batch.
export async function listLatestPrices(db: DbOrTx, batchIds: number[]) {
	if (batchIds.length === 0) return [];
	const latestLines = db
		.select({ id: max(purchaseReceiptLines.id) })
		.from(purchaseReceiptLines)
		.where(inArray(purchaseReceiptLines.batchId, batchIds))
		.groupBy(purchaseReceiptLines.batchId);
	return db
		.select({
			batchId: purchaseReceiptLines.batchId,
			unitPrice: purchaseReceiptLines.unitPrice,
			unitFactor: purchaseReceiptLines.unitFactor
		})
		.from(purchaseReceiptLines)
		.where(inArray(purchaseReceiptLines.id, latestLines));
}
