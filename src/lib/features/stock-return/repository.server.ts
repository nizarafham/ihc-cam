import { and, asc, count, desc, eq, inArray, like, sql, type SQL } from 'drizzle-orm';
import type { DateRange, ListWindow } from '#lib/list-query.ts';
import { alias } from 'drizzle-orm/mysql-core';
import { caseById } from '#lib/server/db/case-by-id.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { timeInRange } from '#lib/server/db/date-range.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	clinics,
	inventoryBatches,
	inventoryItems,
	inventoryLocations,
	stockReturnLines,
	stockReturns,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';
import type { StockReturnStatus } from './constants.ts';

// null = semua lokasi (Farmasi CAM); selain itu hanya lokasi klinik dalam scope.
export type ReturnFilter = {
	locationIds: number[] | null;
	status: StockReturnStatus | null;
	// Satu IHC pilihan user, di dalam hak lihatnya.
	companyId: string | null;
	// Bagian dari nomor retur.
	search: string;
	range: DateRange;
};

function locationCondition(locationIds: number[] | null): SQL | undefined {
	if (locationIds === null) return undefined;
	if (locationIds.length === 0) return sql`false`;
	return inArray(stockReturns.locationId, locationIds);
}

// Query yang memakai kondisi ini harus join inventoryLocations dan clinics.
function listCondition(filter: ReturnFilter) {
	return and(
		locationCondition(filter.locationIds),
		filter.status ? eq(stockReturns.status, filter.status) : undefined,
		filter.companyId ? eq(clinics.companyId, filter.companyId) : undefined,
		filter.search ? like(stockReturns.number, containsPattern(filter.search)) : undefined,
		timeInRange(stockReturns.sentAt, filter.range)
	);
}

const RETURN_ORDER: SortOptions = {
	no: [[stockReturns.id, desc]],
	tanggal: [
		[stockReturns.sentAt, asc],
		[stockReturns.id, asc]
	]
};

const senders = alias(user, 'senders');
const receivers = alias(user, 'receivers');

export async function listReturns(db: DbOrTx, filter: ReturnFilter & ListWindow) {
	return db
		.select({
			id: stockReturns.id,
			number: stockReturns.number,
			status: stockReturns.status,
			clinicName: clinics.name,
			sentAt: stockReturns.sentAt,
			senderName: senders.name
		})
		.from(stockReturns)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockReturns.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.innerJoin(senders, eq(senders.id, stockReturns.sentBy))
		.where(listCondition(filter))
		.orderBy(...sortOrder(RETURN_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

// Dijumlah per satuan dasar, karena item yang berbeda bisa punya satuan dasar berbeda.
export async function sumReturnQuantities(db: DbOrTx, returnIds: number[]) {
	if (returnIds.length === 0) return [];
	return db
		.select({
			returnId: stockReturnLines.returnId,
			unitName: units.name,
			qty: sql<number>`sum(${stockReturnLines.qtySentBase})`.mapWith(Number)
		})
		.from(stockReturnLines)
		.innerJoin(inventoryItems, eq(inventoryItems.id, stockReturnLines.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.where(inArray(stockReturnLines.returnId, returnIds))
		.groupBy(stockReturnLines.returnId, units.id, units.name)
		.orderBy(asc(units.name));
}

export async function countReturns(db: DbOrTx, filter: ReturnFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(stockReturns)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockReturns.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.where(listCondition(filter));
	return row?.total ?? 0;
}

export async function countByStatus(db: DbOrTx, status: StockReturnStatus) {
	const [row] = await db
		.select({ total: count() })
		.from(stockReturns)
		.where(eq(stockReturns.status, status));
	return row?.total ?? 0;
}

export async function findReturnById(db: DbOrTx, returnId: number) {
	const [row] = await db
		.select({
			id: stockReturns.id,
			number: stockReturns.number,
			status: stockReturns.status,
			locationId: stockReturns.locationId,
			companyId: clinics.companyId,
			clinicName: clinics.name,
			reason: stockReturns.reason,
			sentBy: stockReturns.sentBy,
			sentAt: stockReturns.sentAt,
			senderName: senders.name,
			receivedAt: stockReturns.receivedAt,
			receiverName: receivers.name
		})
		.from(stockReturns)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockReturns.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.innerJoin(senders, eq(senders.id, stockReturns.sentBy))
		.leftJoin(receivers, eq(receivers.id, stockReturns.receivedBy))
		.where(eq(stockReturns.id, returnId));
	return row;
}

export async function listReturnLines(db: DbOrTx, returnId: number) {
	return db
		.select({
			id: stockReturnLines.id,
			itemId: stockReturnLines.itemId,
			itemCode: inventoryItems.code,
			itemName: inventoryItems.name,
			baseUnitName: units.name,
			batchId: stockReturnLines.batchId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn,
			qtySentBase: stockReturnLines.qtySentBase,
			qtyReceivedBase: stockReturnLines.qtyReceivedBase
		})
		.from(stockReturnLines)
		.innerJoin(inventoryItems, eq(inventoryItems.id, stockReturnLines.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, stockReturnLines.batchId))
		.where(eq(stockReturnLines.returnId, returnId))
		.orderBy(asc(stockReturnLines.id));
}

export async function findReturnIdByNumber(db: DbOrTx, number: string) {
	const [row] = await db
		.select({ id: stockReturns.id })
		.from(stockReturns)
		.where(eq(stockReturns.number, number));
	return row?.id;
}

export async function insertReturn(
	db: DbOrTx,
	values: {
		number: string;
		locationId: number;
		status: StockReturnStatus;
		reason: string;
		sentBy: string;
		sentAt: Date;
	}
): Promise<number> {
	const [row] = await db.insert(stockReturns).values(values).$returningId();
	if (!row) throw new Error('Insert stock_returns tidak mengembalikan id');
	return row.id;
}

export async function insertReturnLines(
	db: DbOrTx,
	rows: { returnId: number; itemId: number; batchId: number; qtySentBase: number }[]
) {
	if (rows.length === 0) return;
	await db.insert(stockReturnLines).values(rows);
}

// Hanya berhasil jika status masih `from`; mengembalikan jumlah baris yang berubah (0 atau 1).
export async function updateStatusIf(
	db: DbOrTx,
	returnId: number,
	from: StockReturnStatus,
	to: StockReturnStatus,
	values: { receivedBy: string; receivedAt: Date }
): Promise<number> {
	const [result] = await db
		.update(stockReturns)
		.set({ ...values, status: to })
		.where(and(eq(stockReturns.id, returnId), eq(stockReturns.status, from)));
	return result.affectedRows;
}

export async function setReceivedQuantities(db: DbOrTx, rows: { id: number; qty: number }[]) {
	if (rows.length === 0) return;
	await db
		.update(stockReturnLines)
		.set({ qtyReceivedBase: caseById(stockReturnLines.id, rows) })
		.where(
			inArray(
				stockReturnLines.id,
				rows.map((row) => row.id)
			)
		);
}
