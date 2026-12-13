import { and, asc, count, desc, eq, inArray, like, sql, type SQL } from 'drizzle-orm';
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

const baseUnits = alias(units, 'base_units');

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

export async function insertSupplier(
	db: DbOrTx,
	values: SupplierValues,
	createdBy: string | null
): Promise<number> {
	const [row] = await db
		.insert(suppliers)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert suppliers tidak mengembalikan id');
	return row.id;
}

export async function updateSupplier(
	db: DbOrTx,
	supplierId: number,
	values: SupplierValues,
	updatedBy: string
) {
	await db
		.update(suppliers)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(suppliers.id, supplierId));
}

export async function setSupplierActive(
	db: DbOrTx,
	supplierId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(suppliers)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(suppliers.id, supplierId));
}

// ---- Penerimaan

export type ReceiptValues = {
	number: string;
	supplierId: number;
	receivedOn: string;
	note: string | null;
	createdBy: string;
	createdAt: Date;
};

export type ReceiptLineValues = {
	receiptId: number;
	itemId: number;
	batchId: number;
	itemUnitId: number;
	unitFactor: number;
	qty: number;
	qtyBase: number;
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
		search ? like(suppliers.name, pattern) : undefined,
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

export async function listReceipts(db: DbOrTx, filter: ReceiptFilter & ListWindow) {
	return db
		.select({
			id: purchaseReceipts.id,
			number: purchaseReceipts.number,
			receivedOn: purchaseReceipts.receivedOn,
			supplierName: suppliers.name
		})
		.from(purchaseReceipts)
		.innerJoin(suppliers, eq(suppliers.id, purchaseReceipts.supplierId))
		.where(receiptCondition(filter))
		.orderBy(...sortOrder(RECEIPT_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

// Dijumlah per satuan dasar, karena item yang berbeda bisa punya satuan dasar berbeda.
export async function sumReceiptQuantities(db: DbOrTx, receiptIds: number[]) {
	if (receiptIds.length === 0) return [];
	return db
		.select({
			receiptId: purchaseReceiptLines.receiptId,
			unitName: baseUnits.name,
			qty: sql<number>`sum(${purchaseReceiptLines.qtyBase})`.mapWith(Number)
		})
		.from(purchaseReceiptLines)
		.innerJoin(inventoryItems, eq(inventoryItems.id, purchaseReceiptLines.itemId))
		.innerJoin(baseUnits, eq(baseUnits.id, inventoryItems.baseUnitId))
		.where(inArray(purchaseReceiptLines.receiptId, receiptIds))
		.groupBy(purchaseReceiptLines.receiptId, baseUnits.id, baseUnits.name)
		.orderBy(asc(baseUnits.name));
}

export async function countReceipts(db: DbOrTx, filter: ReceiptFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(purchaseReceipts)
		.innerJoin(suppliers, eq(suppliers.id, purchaseReceipts.supplierId))
		.where(receiptCondition(filter));
	return row?.total ?? 0;
}

export async function hasReceiptFromSupplier(db: DbOrTx, supplierId: number) {
	const [row] = await db
		.select({ id: purchaseReceipts.id })
		.from(purchaseReceipts)
		.where(eq(purchaseReceipts.supplierId, supplierId))
		.limit(1);
	return row !== undefined;
}

export async function findReceiptIdByNumber(db: DbOrTx, number: string) {
	const [row] = await db
		.select({ id: purchaseReceipts.id })
		.from(purchaseReceipts)
		.where(eq(purchaseReceipts.number, number));
	return row?.id;
}

export async function findReceiptById(db: DbOrTx, receiptId: number) {
	const [row] = await db
		.select({
			id: purchaseReceipts.id,
			number: purchaseReceipts.number,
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
