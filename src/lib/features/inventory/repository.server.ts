import {
	and,
	asc,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNotNull,
	like,
	lte,
	or,
	sql,
	type SQL
} from 'drizzle-orm';
import type { AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import type { DateRange, ListWindow } from '#lib/list-query.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { timeInRange } from '#lib/server/db/date-range.ts';
import { caseById } from '#lib/server/db/case-by-id.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	clinics,
	dispensings,
	ihcEncounters,
	inventoryBalances,
	inventoryBatches,
	inventoryItems,
	inventoryLedger,
	inventoryLocations,
	itemPhotos,
	purchaseReceipts,
	stockMinimums,
	stockRequests,
	stockReturns,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';
import {
	LOCATION_KIND,
	REFERENCE_TYPE,
	STOCK_CONDITION,
	type LocationKind,
	type ReferenceType,
	type StockCondition
} from './constants.ts';

export type BalanceKey = { locationId: number; itemId: number; batchId: number };

export type LedgerRow = BalanceKey & {
	qtyDelta: number;
	txnType: string;
	referenceType: string | null;
	referenceId: number | null;
	reason: string | null;
	actorUserId: string;
};

// ---- Lokasi

export async function insertLocation(
	db: DbOrTx,
	values: { kind: LocationKind; clinicId: number | null; createdBy: string | null }
) {
	const [row] = await db.insert(inventoryLocations).values(values).$returningId();
	if (!row) throw new Error('Insert inventory_locations tidak mengembalikan id');
	return row.id;
}

const locationColumns = {
	id: inventoryLocations.id,
	kind: inventoryLocations.kind,
	clinicId: inventoryLocations.clinicId,
	companyId: clinics.companyId,
	companyName: clinics.companyName,
	clinicName: clinics.name
};

// companyIds null = semua lokasi (role global). Gudang CAM hanya ikut untuk role global.
export async function listLocations(db: DbOrTx, filter: { companyIds: string[] | null }) {
	if (filter.companyIds?.length === 0) return [];
	return db
		.select(locationColumns)
		.from(inventoryLocations)
		.leftJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.where(filter.companyIds ? inArray(clinics.companyId, filter.companyIds) : undefined)
		.orderBy(asc(inventoryLocations.kind), asc(clinics.name));
}

export async function findLocationById(db: DbOrTx, locationId: number) {
	const [row] = await db
		.select(locationColumns)
		.from(inventoryLocations)
		.leftJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.where(eq(inventoryLocations.id, locationId));
	return row;
}

export async function findWarehouseId(db: DbOrTx) {
	const [row] = await db
		.select({ id: inventoryLocations.id })
		.from(inventoryLocations)
		.where(eq(inventoryLocations.kind, LOCATION_KIND.CAM_WAREHOUSE))
		.orderBy(asc(inventoryLocations.id))
		.limit(1);
	return row?.id;
}

export async function findClinicLocationId(db: DbOrTx, clinicId: number) {
	const [row] = await db
		.select({ id: inventoryLocations.id })
		.from(inventoryLocations)
		.where(eq(inventoryLocations.clinicId, clinicId));
	return row?.id;
}

// ---- Batch

export type BatchInput = { itemId: number; batchNumber: string; expiresOn: string | null };

// Batch yang sudah ada tidak diubah: kedaluwarsanya dibandingkan oleh pemanggil.
export async function insertMissingBatches(tx: Tx, batches: BatchInput[]) {
	if (batches.length === 0) return;
	await tx
		.insert(inventoryBatches)
		.values(batches)
		.onDuplicateKeyUpdate({ set: { id: sql`${inventoryBatches.id}` } });
}

export async function selectBatches(db: DbOrTx, keys: { itemId: number; batchNumber: string }[]) {
	if (keys.length === 0) return [];
	return db
		.select({
			id: inventoryBatches.id,
			itemId: inventoryBatches.itemId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn
		})
		.from(inventoryBatches)
		.where(
			sql`(${inventoryBatches.itemId}, ${inventoryBatches.batchNumber}) in (${sql.join(
				keys.map((key) => sql`(${key.itemId}, ${key.batchNumber})`),
				sql`, `
			)})`
		);
}

export async function selectBatchesByIds(db: DbOrTx, batchIds: number[]) {
	if (batchIds.length === 0) return [];
	return db
		.select({
			id: inventoryBatches.id,
			itemId: inventoryBatches.itemId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn
		})
		.from(inventoryBatches)
		.where(inArray(inventoryBatches.id, batchIds));
}

// ---- Saldo dan ledger (hanya dipanggil dari ledger.server.ts)

function balanceKeyIn(keys: BalanceKey[]) {
	return sql`(${inventoryBalances.locationId}, ${inventoryBalances.itemId}, ${inventoryBalances.batchId}) in (${sql.join(
		keys.map((key) => sql`(${key.locationId}, ${key.itemId}, ${key.batchId})`),
		sql`, `
	)})`;
}

// Kunci harus sudah terurut, supaya urutan lock antar-transaksi selalu sama.
export async function ensureBalanceRows(tx: Tx, keys: BalanceKey[]) {
	await tx
		.insert(inventoryBalances)
		.values(keys.map((key) => ({ ...key, qty: 0 })))
		.onDuplicateKeyUpdate({ set: { id: sql`${inventoryBalances.id}` } });
}

export async function lockBalances(tx: Tx, keys: BalanceKey[]) {
	return tx
		.select({
			id: inventoryBalances.id,
			locationId: inventoryBalances.locationId,
			itemId: inventoryBalances.itemId,
			batchId: inventoryBalances.batchId,
			qty: inventoryBalances.qty
		})
		.from(inventoryBalances)
		.where(balanceKeyIn(keys))
		.orderBy(
			asc(inventoryBalances.locationId),
			asc(inventoryBalances.itemId),
			asc(inventoryBalances.batchId)
		)
		.for('update');
}

export async function insertLedgerRows(tx: Tx, rows: LedgerRow[]) {
	await tx.insert(inventoryLedger).values(rows);
}

export async function updateBalanceQuantities(tx: Tx, rows: { id: number; qty: number }[]) {
	await tx
		.update(inventoryBalances)
		.set({ qty: caseById(inventoryBalances.id, rows) })
		.where(
			inArray(
				inventoryBalances.id,
				rows.map((row) => row.id)
			)
		);
}

// ---- Baca stok

export type BatchStockRow = {
	itemId: number;
	batchId: number;
	batchNumber: string;
	expiresOn: string | null;
	qty: number;
};

export async function listBatchStock(
	db: DbOrTx,
	locationId: number,
	itemIds: number[]
): Promise<BatchStockRow[]> {
	if (itemIds.length === 0) return [];
	return db
		.select({
			itemId: inventoryBalances.itemId,
			batchId: inventoryBalances.batchId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn,
			qty: inventoryBalances.qty
		})
		.from(inventoryBalances)
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, inventoryBalances.batchId))
		.where(
			and(
				eq(inventoryBalances.locationId, locationId),
				inArray(inventoryBalances.itemId, itemIds),
				gt(inventoryBalances.qty, 0)
			)
		)
		.orderBy(
			asc(inventoryBalances.itemId),
			sql`${inventoryBatches.expiresOn} is null`,
			asc(inventoryBatches.expiresOn),
			asc(inventoryBalances.batchId)
		);
}

// Semua batch bersaldo di satu lokasi beserta item-nya, untuk memilih stok yang dikeluarkan (retur).
export async function listLocationBatches(db: DbOrTx, locationId: number) {
	return db
		.select({
			itemId: inventoryItems.id,
			itemCode: inventoryItems.code,
			itemName: inventoryItems.name,
			baseUnitName: units.name,
			batchId: inventoryBalances.batchId,
			batchNumber: inventoryBatches.batchNumber,
			expiresOn: inventoryBatches.expiresOn,
			qty: inventoryBalances.qty
		})
		.from(inventoryBalances)
		.innerJoin(inventoryItems, eq(inventoryItems.id, inventoryBalances.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, inventoryBalances.batchId))
		.where(and(eq(inventoryBalances.locationId, locationId), gt(inventoryBalances.qty, 0)))
		.orderBy(
			asc(inventoryItems.name),
			asc(inventoryBatches.expiresOn),
			asc(inventoryBalances.batchId)
		);
}

export type StockListFilter = {
	locationId: number;
	search: string;
	condition: StockCondition | null;
	// Saldo kurang dari angka ini.
	below: number | null;
};

const STOCK_ORDER: SortOptions = {
	no: [
		[inventoryItems.name, asc],
		[inventoryItems.id, asc]
	]
};

function stockSearch(search: string): SQL | undefined {
	if (!search) return undefined;
	const pattern = containsPattern(search);
	return or(like(inventoryItems.name, pattern), like(inventoryItems.code, pattern));
}

const stockQty = sql`coalesce(sum(${inventoryBalances.qty}), 0)`;
const totalQty = sql<number>`cast(${stockQty} as signed)`.mapWith(Number);

const balanceAt = (locationId: number) =>
	and(
		eq(inventoryBalances.itemId, inventoryItems.id),
		eq(inventoryBalances.locationId, locationId)
	);
const minimumAt = (locationId: number) =>
	and(eq(stockMinimums.itemId, inventoryItems.id), eq(stockMinimums.locationId, locationId));

// Item yang belum pernah masuk tetap tampil dengan saldo 0 jika minimumnya diatur. Tanpa ini item itu
// terhitung di stok menipis tetapi tidak terlihat di daftar stok (AC-INV-02).
function stockWhere(filter: StockListFilter) {
	return and(
		or(
			isNotNull(inventoryBalances.id),
			and(gt(stockMinimums.minQty, 0), eq(inventoryItems.isActive, true))
		),
		filter.condition === STOCK_CONDITION.LOW ? eq(inventoryItems.isActive, true) : undefined,
		stockSearch(filter.search)
	);
}

// Saringan atas saldo total item, jadi masuk HAVING. Item tanpa minimum tidak pernah "di bawah minimum".
function stockHaving(filter: StockListFilter) {
	return and(
		filter.condition === STOCK_CONDITION.LOW
			? sql`${stockQty} < ${stockMinimums.minQty}`
			: undefined,
		filter.condition === STOCK_CONDITION.EMPTY ? sql`${stockQty} <= 0` : undefined,
		filter.below === null ? undefined : sql`${stockQty} < ${filter.below}`
	);
}

export async function listStock(db: DbOrTx, filter: StockListFilter & ListWindow) {
	return db
		.select({
			itemId: inventoryItems.id,
			code: inventoryItems.code,
			name: inventoryItems.name,
			itemType: inventoryItems.itemType,
			isActive: inventoryItems.isActive,
			baseUnitName: units.name,
			qty: totalQty,
			minQty: stockMinimums.minQty,
			photoCreatedAt: itemPhotos.createdAt,
			photoUpdatedAt: itemPhotos.updatedAt
		})
		.from(inventoryItems)
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.leftJoin(inventoryBalances, balanceAt(filter.locationId))
		.leftJoin(stockMinimums, minimumAt(filter.locationId))
		.leftJoin(itemPhotos, eq(itemPhotos.itemId, inventoryItems.id))
		.where(stockWhere(filter))
		.groupBy(
			inventoryItems.id,
			units.name,
			stockMinimums.minQty,
			itemPhotos.createdAt,
			itemPhotos.updatedAt
		)
		.having(stockHaving(filter))
		.orderBy(...sortOrder(STOCK_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countStock(db: DbOrTx, filter: StockListFilter) {
	const items = db
		.select({ itemId: inventoryItems.id })
		.from(inventoryItems)
		.leftJoin(inventoryBalances, balanceAt(filter.locationId))
		.leftJoin(stockMinimums, minimumAt(filter.locationId))
		.where(stockWhere(filter))
		.groupBy(inventoryItems.id, stockMinimums.minQty)
		.having(stockHaving(filter))
		.as('stock_items');
	const [row] = await db.select({ total: count() }).from(items);
	return row?.total ?? 0;
}

// ---- Riwayat ledger

export type LedgerListFilter = { locationIds: number[]; itemId: number | null; range: DateRange };

function ledgerCondition(filter: LedgerListFilter) {
	return and(
		inArray(inventoryLedger.locationId, filter.locationIds),
		filter.itemId ? eq(inventoryLedger.itemId, filter.itemId) : undefined,
		timeInRange(inventoryLedger.createdAt, filter.range)
	);
}

// Append-only, jadi urutan id sama dengan urutan waktu.
const LEDGER_ORDER: SortOptions = {
	no: [[inventoryLedger.id, desc]],
	tanggal: [[inventoryLedger.id, asc]]
};

const referenceOf = (type: ReferenceType, id: AnyMySqlColumn) =>
	and(eq(inventoryLedger.referenceType, type), eq(inventoryLedger.referenceId, id));

export async function listLedger(db: DbOrTx, filter: LedgerListFilter & ListWindow) {
	return db
		.select({
			id: inventoryLedger.id,
			createdAt: inventoryLedger.createdAt,
			locationId: inventoryLedger.locationId,
			itemCode: inventoryItems.code,
			itemName: inventoryItems.name,
			baseUnitName: units.name,
			batchNumber: inventoryBatches.batchNumber,
			qtyDelta: inventoryLedger.qtyDelta,
			txnType: inventoryLedger.txnType,
			referenceType: inventoryLedger.referenceType,
			// Pemberian obat ditampilkan dengan nomor kunjungannya (D-79).
			referenceNumber: sql<
				string | null
			>`coalesce(${purchaseReceipts.number}, ${stockRequests.number}, ${stockReturns.number}, ${ihcEncounters.number})`,
			reason: inventoryLedger.reason,
			actorName: user.name
		})
		.from(inventoryLedger)
		.innerJoin(inventoryItems, eq(inventoryItems.id, inventoryLedger.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, inventoryLedger.batchId))
		.innerJoin(user, eq(user.id, inventoryLedger.actorUserId))
		.leftJoin(purchaseReceipts, referenceOf(REFERENCE_TYPE.PURCHASE_RECEIPT, purchaseReceipts.id))
		.leftJoin(stockRequests, referenceOf(REFERENCE_TYPE.STOCK_REQUEST, stockRequests.id))
		.leftJoin(stockReturns, referenceOf(REFERENCE_TYPE.STOCK_RETURN, stockReturns.id))
		.leftJoin(dispensings, referenceOf(REFERENCE_TYPE.DISPENSING, dispensings.id))
		.leftJoin(ihcEncounters, eq(ihcEncounters.id, dispensings.encounterId))
		.where(ledgerCondition(filter))
		.orderBy(...sortOrder(LEDGER_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countLedger(db: DbOrTx, filter: LedgerListFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(inventoryLedger)
		.where(ledgerCondition(filter));
	return row?.total ?? 0;
}

// ---- Stok minimum dan stok menipis

export async function findMinimum(db: DbOrTx, itemId: number, locationId: number) {
	const [row] = await db
		.select({ minQty: stockMinimums.minQty })
		.from(stockMinimums)
		.where(and(eq(stockMinimums.itemId, itemId), eq(stockMinimums.locationId, locationId)));
	return row?.minQty;
}

// Pelaku dicatat sebagai pembuat saat baris baru, dan sebagai pengubah saat baris sudah ada.
export async function upsertMinimum(
	db: DbOrTx,
	values: { itemId: number; locationId: number; minQty: number },
	actorUserId: string | null
) {
	await db
		.insert(stockMinimums)
		.values({ ...values, createdBy: actorUserId })
		.onDuplicateKeyUpdate({
			set: { minQty: values.minQty, updatedBy: actorUserId, updatedAt: new Date() }
		});
}

export type MinimumLocationFilter = {
	itemId: number;
	// Gudang tidak punya baris clinics, jadi pencariannya diputuskan service lewat nama tetapnya.
	includeWarehouse: boolean;
	companyIds: string[] | null;
	search: string;
};

// Gudang selalu di atas, lalu klinik urut nama.
const MINIMUM_LOCATION_ORDER: SortOptions = {
	no: [
		[inventoryLocations.kind, asc],
		[clinics.name, asc],
		[inventoryLocations.id, asc]
	]
};

function minimumLocationWhere(filter: MinimumLocationFilter) {
	const clinicConditions: SQL[] = [eq(inventoryLocations.kind, LOCATION_KIND.CLINIC)];
	if (filter.companyIds) clinicConditions.push(inArray(clinics.companyId, filter.companyIds));
	if (filter.search) {
		const pattern = containsPattern(filter.search);
		const search = or(like(clinics.name, pattern), like(clinics.companyName, pattern));
		if (search) clinicConditions.push(search);
	}
	return or(
		filter.includeWarehouse ? eq(inventoryLocations.kind, LOCATION_KIND.CAM_WAREHOUSE) : undefined,
		and(...clinicConditions)
	);
}

const isEmptyScope = (filter: MinimumLocationFilter) =>
	!filter.includeWarehouse && filter.companyIds?.length === 0;

// Satu baris per lokasi, termasuk yang minimumnya belum diatur untuk item ini.
export async function listMinimumLocationPage(
	db: DbOrTx,
	filter: MinimumLocationFilter & ListWindow
) {
	if (isEmptyScope(filter)) return [];
	return db
		.select({ ...locationColumns, minQty: stockMinimums.minQty })
		.from(inventoryLocations)
		.leftJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.leftJoin(
			stockMinimums,
			and(
				eq(stockMinimums.locationId, inventoryLocations.id),
				eq(stockMinimums.itemId, filter.itemId)
			)
		)
		.where(minimumLocationWhere(filter))
		.orderBy(...sortOrder(MINIMUM_LOCATION_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countMinimumLocations(db: DbOrTx, filter: MinimumLocationFilter) {
	if (isEmptyScope(filter)) return 0;
	const [row] = await db
		.select({ total: count() })
		.from(inventoryLocations)
		.leftJoin(clinics, eq(clinics.id, inventoryLocations.clinicId))
		.where(minimumLocationWhere(filter));
	return row?.total ?? 0;
}

export async function listMinimumItemIds(db: DbOrTx, locationId: number) {
	const rows = await db
		.select({ itemId: stockMinimums.itemId })
		.from(stockMinimums)
		.where(eq(stockMinimums.locationId, locationId));
	return rows.map((row) => row.itemId);
}

// Saldo 0 tanpa baris saldo tetap dihitung lewat LEFT JOIN, supaya item yang habis ikut muncul (AC-INV-02).
// locationIds null = semua lokasi.
function lowStockQuery(db: DbOrTx, locationIds: number[] | null) {
	const qty = sql<number>`cast(coalesce(sum(${inventoryBalances.qty}), 0) as signed)`.mapWith(
		Number
	);
	return db
		.select({
			locationId: stockMinimums.locationId,
			itemId: stockMinimums.itemId,
			code: inventoryItems.code,
			name: inventoryItems.name,
			// Diberi alias karena countLowStock memakai query ini sebagai tabel turunan, yang tidak boleh punya dua kolom `name`.
			baseUnitName: sql<string>`${units.name}`.as('base_unit_name'),
			minQty: stockMinimums.minQty,
			qty
		})
		.from(stockMinimums)
		.innerJoin(inventoryItems, eq(inventoryItems.id, stockMinimums.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.leftJoin(
			inventoryBalances,
			and(
				eq(inventoryBalances.locationId, stockMinimums.locationId),
				eq(inventoryBalances.itemId, stockMinimums.itemId)
			)
		)
		.where(
			and(
				eq(inventoryItems.isActive, true),
				locationIds ? inArray(stockMinimums.locationId, locationIds) : undefined
			)
		)
		.groupBy(stockMinimums.id, inventoryItems.id, units.name)
		.having(sql`coalesce(sum(${inventoryBalances.qty}), 0) < ${stockMinimums.minQty}`);
}

const LOW_STOCK_ORDER: SortOptions = {
	no: [
		[stockMinimums.locationId, asc],
		[inventoryItems.name, asc],
		[stockMinimums.id, asc]
	]
};

export async function listLowStock(db: DbOrTx, filter: { locationIds: number[] } & ListWindow) {
	return lowStockQuery(db, filter.locationIds)
		.orderBy(...sortOrder(LOW_STOCK_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countLowStock(db: DbOrTx, locationIds: number[] | null) {
	const [row] = await db
		.select({ total: count() })
		.from(lowStockQuery(db, locationIds).as('low_stock'));
	return row?.total ?? 0;
}

// ---- Stok kedaluwarsa dan yang akan kedaluwarsa (D-86)

// locationIds null = semua lokasi. until = tanggal kedaluwarsa paling akhir yang ikut.
export type ExpiringStockFilter = { locationIds: number[] | null; until: string };

// Item nonaktif ikut: stoknya tetap harus diretur atau dikeluarkan.
function expiringStockWhere({ locationIds, until }: ExpiringStockFilter) {
	return and(
		gt(inventoryBalances.qty, 0),
		lte(inventoryBatches.expiresOn, until),
		locationIds ? inArray(inventoryBalances.locationId, locationIds) : undefined
	);
}

const EXPIRING_STOCK_ORDER: SortOptions = {
	no: [
		[inventoryBatches.expiresOn, asc],
		[inventoryItems.name, asc],
		[inventoryBalances.id, asc]
	]
};

export async function listExpiringStock(db: DbOrTx, filter: ExpiringStockFilter & ListWindow) {
	return db
		.select({
			id: inventoryBalances.id,
			locationId: inventoryBalances.locationId,
			code: inventoryItems.code,
			name: inventoryItems.name,
			baseUnitName: units.name,
			batchNumber: inventoryBatches.batchNumber,
			// Baris tanpa tanggal kedaluwarsa sudah disaring oleh expiringStockWhere.
			expiresOn: sql<string>`${inventoryBatches.expiresOn}`.mapWith(inventoryBatches.expiresOn),
			qty: inventoryBalances.qty
		})
		.from(inventoryBalances)
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, inventoryBalances.batchId))
		.innerJoin(inventoryItems, eq(inventoryItems.id, inventoryBalances.itemId))
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.where(expiringStockWhere(filter))
		.orderBy(...sortOrder(EXPIRING_STOCK_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countExpiringStock(db: DbOrTx, filter: ExpiringStockFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(inventoryBalances)
		.innerJoin(inventoryBatches, eq(inventoryBatches.id, inventoryBalances.batchId))
		.where(expiringStockWhere(filter));
	return row?.total ?? 0;
}
