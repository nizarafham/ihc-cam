import { and, asc, count, desc, eq, inArray, like, or, sql, type SQL } from 'drizzle-orm';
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
	itemUnits,
	stockRequestItems,
	stockRequests,
	stockRequestShipments,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';
import type { StockRequestStatus } from './constants.ts';

// Siapa melihat apa ditentukan service; repository hanya menerjemahkannya ke SQL.
export type RequestVisibility =
	{ all: true } | { all: false; locationIds: number[]; statuses: readonly StockRequestStatus[] };

function visibilityCondition(visibility: RequestVisibility): SQL | undefined {
	if (visibility.all) return undefined;
	const conditions: SQL[] = [];
	if (visibility.locationIds.length > 0) {
		conditions.push(inArray(stockRequests.locationId, visibility.locationIds));
	}
	if (visibility.statuses.length > 0) {
		conditions.push(inArray(stockRequests.status, [...visibility.statuses]));
	}
	return conditions.length > 0 ? or(...conditions) : sql`false`;
}

export type RequestListFilter = {
	visibility: RequestVisibility;
	status: StockRequestStatus | null;
	// Satu IHC pilihan user, di dalam hak lihatnya.
	companyId: string | null;
	// Bagian dari nomor permintaan.
	search: string;
	range: DateRange;
};

// Query yang memakai kondisi ini harus join inventoryLocations dan clinics.
function listCondition(filter: RequestListFilter) {
	return and(
		visibilityCondition(filter.visibility),
		filter.status ? eq(stockRequests.status, filter.status) : undefined,
		filter.companyId ? eq(clinics.companyId, filter.companyId) : undefined,
		filter.search ? like(stockRequests.number, containsPattern(filter.search)) : undefined,
		timeInRange(stockRequests.requestedAt, filter.range)
	);
}

const REQUEST_ORDER: SortOptions = {
	no: [[stockRequests.id, desc]],
	tanggal: [
		[stockRequests.requestedAt, asc],
		[stockRequests.id, asc]
	]
};

const requesters = alias(user, 'requesters');
const reviewers = alias(user, 'reviewers');
const shippers = alias(user, 'shippers');
const receivers = alias(user, 'receivers');

export async function listRequests(db: DbOrTx, filter: RequestListFilter & ListWindow) {
	return db
		.select({
			id: stockRequests.id,
			number: stockRequests.number,
			status: stockRequests.status,
			clinicName: clinics.name,
			requestedAt: stockRequests.requestedAt,
			requesterName: requesters.name,
			itemCount: count(stockRequestItems.id)
		})
		.from(stockRequests)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockRequests.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.innerJoin(requesters, eq(requesters.id, stockRequests.requestedBy))
		.leftJoin(stockRequestItems, eq(stockRequestItems.requestId, stockRequests.id))
		.where(listCondition(filter))
		.groupBy(stockRequests.id, clinics.name, requesters.name)
		.orderBy(...sortOrder(REQUEST_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countRequests(db: DbOrTx, filter: RequestListFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(stockRequests)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockRequests.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.where(listCondition(filter));
	return row?.total ?? 0;
}

// locationIds null berarti semua IHC.
export async function countByStatus(
	db: DbOrTx,
	{ status, locationIds }: { status: StockRequestStatus; locationIds: number[] | null }
) {
	const [row] = await db
		.select({ total: count() })
		.from(stockRequests)
		.where(
			and(
				eq(stockRequests.status, status),
				locationIds ? inArray(stockRequests.locationId, locationIds) : undefined
			)
		);
	return row?.total ?? 0;
}

export async function findRequestIdByNumber(db: DbOrTx, number: string) {
	const [row] = await db
		.select({ id: stockRequests.id })
		.from(stockRequests)
		.where(eq(stockRequests.number, number));
	return row?.id;
}

export async function findRequestById(db: DbOrTx, requestId: number) {
	const [row] = await db
		.select({
			id: stockRequests.id,
			number: stockRequests.number,
			status: stockRequests.status,
			locationId: stockRequests.locationId,
			companyId: clinics.companyId,
			companyName: clinics.companyName,
			clinicName: clinics.name,
			note: stockRequests.note,
			requestedBy: stockRequests.requestedBy,
			requestedAt: stockRequests.requestedAt,
			requesterName: requesters.name,
			reviewedAt: stockRequests.reviewedAt,
			reviewerName: reviewers.name,
			reviewReason: stockRequests.reviewReason,
			shippedBy: stockRequests.shippedBy,
			shippedAt: stockRequests.shippedAt,
			shipperName: shippers.name,
			shipReason: stockRequests.shipReason,
			receivedAt: stockRequests.receivedAt,
			receiverName: receivers.name
		})
		.from(stockRequests)
		.innerJoin(inventoryLocations, eq(inventoryLocations.id, stockRequests.locationId))
		.innerJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.innerJoin(requesters, eq(requesters.id, stockRequests.requestedBy))
		.leftJoin(reviewers, eq(reviewers.id, stockRequests.reviewedBy))
		.leftJoin(shippers, eq(shippers.id, stockRequests.shippedBy))
		.leftJoin(receivers, eq(receivers.id, stockRequests.receivedBy))
		.where(eq(stockRequests.id, requestId));
	return row;
}

const baseUnits = alias(units, 'base_units');

export async function listRequestItems(db: DbOrTx, requestId: number) {
	return db
		.select({
			id: stockRequestItems.id,
			itemId: stockRequestItems.itemId,
			itemCode: inventoryItems.code,
			itemName: inventoryItems.name,
			unitName: units.name,
			baseUnitName: baseUnits.name,
			unitFactor: stockRequestItems.unitFactor,
			qtyRequested: stockRequestItems.qtyRequested,
			qtyRequestedBase: stockRequestItems.qtyRequestedBase,
			qtyApprovedBase: stockRequestItems.qtyApprovedBase
		})
		.from(stockRequestItems)
		.innerJoin(inventoryItems, eq(inventoryItems.id, stockRequestItems.itemId))
		.innerJoin(itemUnits, eq(itemUnits.id, stockRequestItems.itemUnitId))
		.innerJoin(units, eq(units.id, itemUnits.unitId))
		.innerJoin(baseUnits, eq(baseUnits.id, inventoryItems.baseUnitId))
		.where(eq(stockRequestItems.requestId, requestId))
		.orderBy(asc(stockRequestItems.id));
}

export async function listShipments(db: DbOrTx, requestId: number) {
	return db
		.select({
			id: stockRequestShipments.id,
			requestItemId: stockRequestShipments.requestItemId,
			itemId: stockRequestItems.itemId,
			batchId: stockRequestShipments.batchId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn,
			qtyShippedBase: stockRequestShipments.qtyShippedBase,
			qtyReceivedBase: stockRequestShipments.qtyReceivedBase,
			unitPrice: stockRequestShipments.unitPrice
		})
		.from(stockRequestShipments)
		.innerJoin(stockRequestItems, eq(stockRequestItems.id, stockRequestShipments.requestItemId))
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, stockRequestShipments.batchId))
		.where(eq(stockRequestItems.requestId, requestId))
		.orderBy(asc(stockRequestShipments.requestItemId), asc(stockRequestShipments.id));
}

export async function insertRequest(
	db: DbOrTx,
	values: {
		number: string;
		locationId: number;
		status: StockRequestStatus;
		note: string | null;
		requestedBy: string;
		requestedAt: Date;
	}
): Promise<number> {
	const [row] = await db.insert(stockRequests).values(values).$returningId();
	if (!row) throw new Error('Insert stock_requests tidak mengembalikan id');
	return row.id;
}

export async function insertRequestItems(
	db: DbOrTx,
	rows: {
		requestId: number;
		itemId: number;
		itemUnitId: number;
		unitFactor: number;
		qtyRequested: number;
		qtyRequestedBase: number;
	}[]
) {
	if (rows.length === 0) return;
	await db.insert(stockRequestItems).values(rows);
}

export type TransitionValues = Partial<{
	reviewedBy: string;
	reviewedAt: Date;
	reviewReason: string | null;
	shippedBy: string;
	shippedAt: Date;
	shipReason: string | null;
	receivedBy: string;
	receivedAt: Date;
}>;

// Hanya berhasil jika status masih `from`, jadi dua aksi bersamaan tidak lolos keduanya.
// Mengembalikan jumlah baris yang berubah (0 atau 1).
export async function updateStatusIf(
	db: DbOrTx,
	requestId: number,
	from: StockRequestStatus,
	to: StockRequestStatus,
	values: TransitionValues
): Promise<number> {
	const [result] = await db
		.update(stockRequests)
		.set({ ...values, status: to })
		.where(and(eq(stockRequests.id, requestId), eq(stockRequests.status, from)));
	return result.affectedRows;
}

export async function setApprovedQuantities(db: DbOrTx, rows: { id: number; qty: number }[]) {
	if (rows.length === 0) return;
	await db
		.update(stockRequestItems)
		.set({ qtyApprovedBase: caseById(stockRequestItems.id, rows) })
		.where(
			inArray(
				stockRequestItems.id,
				rows.map((row) => row.id)
			)
		);
}

export async function insertShipments(
	db: DbOrTx,
	rows: { requestItemId: number; batchId: number; qtyShippedBase: number; unitPrice: string }[]
) {
	if (rows.length === 0) return;
	await db.insert(stockRequestShipments).values(rows);
}

export async function setReceivedQuantities(db: DbOrTx, rows: { id: number; qty: number }[]) {
	if (rows.length === 0) return;
	await db
		.update(stockRequestShipments)
		.set({
			qtyReceivedBase: caseById(stockRequestShipments.id, rows)
		})
		.where(
			inArray(
				stockRequestShipments.id,
				rows.map((row) => row.id)
			)
		);
}
