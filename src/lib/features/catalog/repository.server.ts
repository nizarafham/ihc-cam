import { and, asc, count, eq, inArray, like, max, or, type SQL } from 'drizzle-orm';
import type { ListWindow } from '#lib/list-query.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	companyItemPrices,
	inventoryItems,
	inventoryLedger,
	itemPhotos,
	itemUnits,
	stockRequestItems,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';
import type { ItemType, PhotoContentType } from './constants.ts';

// ---- Satuan

export async function listUnits(db: DbOrTx, filter: { activeOnly: boolean }) {
	return db
		.select({ id: units.id, name: units.name, isActive: units.isActive })
		.from(units)
		.where(filter.activeOnly ? eq(units.isActive, true) : undefined)
		.orderBy(asc(units.name));
}

const UNIT_ORDER: SortOptions = { no: [[units.name, asc]] };

export async function listUnitPage(db: DbOrTx, { sort, limit, offset }: ListWindow) {
	return db
		.select({ id: units.id, name: units.name, isActive: units.isActive })
		.from(units)
		.orderBy(...sortOrder(UNIT_ORDER, sort))
		.limit(limit)
		.offset(offset);
}

export async function countUnits(db: DbOrTx) {
	const [row] = await db.select({ total: count() }).from(units);
	return row?.total ?? 0;
}

export async function findUnitById(db: DbOrTx, unitId: number) {
	const [row] = await db
		.select({ id: units.id, name: units.name, isActive: units.isActive })
		.from(units)
		.where(eq(units.id, unitId));
	return row;
}

export async function insertUnit(db: DbOrTx, values: { name: string }, createdBy: string | null) {
	const [row] = await db
		.insert(units)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert units tidak mengembalikan id');
	return row.id;
}

export async function setUnitActive(
	db: DbOrTx,
	unitId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(units)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(units.id, unitId));
}

// ---- Item

export type ItemValues = {
	itemType: ItemType;
	code: string;
	name: string;
	genericName: string | null;
	dosageForm: string | null;
	strength: string | null;
	category: string | null;
	baseUnitId: number;
	requiresBatch: boolean;
};

export type ItemListFilter = { search: string; itemType: ItemType | null };

const ITEM_ORDER: SortOptions = {
	no: [
		[inventoryItems.name, asc],
		[inventoryItems.id, asc]
	]
};

function itemListWhere(filter: ItemListFilter) {
	const conditions: SQL[] = [];
	if (filter.itemType) conditions.push(eq(inventoryItems.itemType, filter.itemType));
	if (filter.search) {
		const pattern = containsPattern(filter.search);
		const search = or(
			like(inventoryItems.name, pattern),
			like(inventoryItems.code, pattern),
			like(inventoryItems.genericName, pattern)
		);
		if (search) conditions.push(search);
	}
	return and(...conditions);
}

export async function listItems(db: DbOrTx, filter: ItemListFilter & ListWindow) {
	return db
		.select({
			id: inventoryItems.id,
			code: inventoryItems.code,
			name: inventoryItems.name,
			itemType: inventoryItems.itemType,
			genericName: inventoryItems.genericName,
			baseUnitName: units.name,
			requiresBatch: inventoryItems.requiresBatch,
			isActive: inventoryItems.isActive,
			photoCreatedAt: itemPhotos.createdAt,
			photoUpdatedAt: itemPhotos.updatedAt
		})
		.from(inventoryItems)
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.leftJoin(itemPhotos, eq(itemPhotos.itemId, inventoryItems.id))
		.where(itemListWhere(filter))
		.orderBy(...sortOrder(ITEM_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countItems(db: DbOrTx, filter: ItemListFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(inventoryItems)
		.where(itemListWhere(filter));
	return row?.total ?? 0;
}

const itemColumns = {
	id: inventoryItems.id,
	itemType: inventoryItems.itemType,
	code: inventoryItems.code,
	name: inventoryItems.name,
	genericName: inventoryItems.genericName,
	dosageForm: inventoryItems.dosageForm,
	strength: inventoryItems.strength,
	category: inventoryItems.category,
	baseUnitId: inventoryItems.baseUnitId,
	baseUnitName: units.name,
	requiresBatch: inventoryItems.requiresBatch,
	isActive: inventoryItems.isActive
};

export async function findItemById(db: DbOrTx, itemId: number) {
	const [row] = await db
		.select(itemColumns)
		.from(inventoryItems)
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.where(eq(inventoryItems.id, itemId));
	return row;
}

export async function listItemsByIds(db: DbOrTx, itemIds: number[]) {
	if (itemIds.length === 0) return [];
	return db
		.select(itemColumns)
		.from(inventoryItems)
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.where(inArray(inventoryItems.id, itemIds));
}

export async function listItemIdsByCodes(db: DbOrTx, codes: string[]) {
	if (codes.length === 0) return [];
	return db
		.select({ id: inventoryItems.id, code: inventoryItems.code })
		.from(inventoryItems)
		.where(inArray(inventoryItems.code, codes));
}

export async function listActiveItems(db: DbOrTx) {
	return db
		.select(itemColumns)
		.from(inventoryItems)
		.innerJoin(units, eq(units.id, inventoryItems.baseUnitId))
		.where(eq(inventoryItems.isActive, true))
		.orderBy(asc(inventoryItems.name));
}

export async function insertItem(db: DbOrTx, values: ItemValues, createdBy: string | null) {
	const [row] = await db
		.insert(inventoryItems)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert inventory_items tidak mengembalikan id');
	return row.id;
}

export async function updateItem(
	db: DbOrTx,
	itemId: number,
	values: ItemValues,
	updatedBy: string
) {
	await db
		.update(inventoryItems)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(inventoryItems.id, itemId));
}

export async function setItemActive(
	db: DbOrTx,
	itemId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(inventoryItems)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(inventoryItems.id, itemId));
}

// Item yang sudah tercatat di ledger atau permintaan stok tidak boleh berubah satuan dasar dan wajib batch-nya.
export async function itemHasTransactions(db: DbOrTx, itemId: number) {
	const [ledger, requests] = await Promise.all([
		db
			.select({ id: inventoryLedger.id })
			.from(inventoryLedger)
			.where(eq(inventoryLedger.itemId, itemId))
			.limit(1),
		db
			.select({ id: stockRequestItems.id })
			.from(stockRequestItems)
			.where(eq(stockRequestItems.itemId, itemId))
			.limit(1)
	]);
	return ledger.length > 0 || requests.length > 0;
}

// ---- Satuan per item

const itemUnitColumns = {
	id: itemUnits.id,
	itemId: itemUnits.itemId,
	unitId: itemUnits.unitId,
	unitName: units.name,
	factor: itemUnits.factor,
	isActive: itemUnits.isActive
};

export async function listItemUnits(db: DbOrTx, itemIds: number[]) {
	if (itemIds.length === 0) return [];
	return db
		.select(itemUnitColumns)
		.from(itemUnits)
		.innerJoin(units, eq(units.id, itemUnits.unitId))
		.where(inArray(itemUnits.itemId, itemIds))
		.orderBy(asc(itemUnits.itemId), asc(itemUnits.factor), asc(itemUnits.id));
}

export async function listItemUnitsByIds(db: DbOrTx, itemUnitIds: number[]) {
	if (itemUnitIds.length === 0) return [];
	return db
		.select(itemUnitColumns)
		.from(itemUnits)
		.innerJoin(units, eq(units.id, itemUnits.unitId))
		.where(inArray(itemUnits.id, itemUnitIds));
}

export async function insertItemUnit(
	db: DbOrTx,
	values: { itemId: number; unitId: number; factor: number },
	createdBy: string | null
) {
	const [row] = await db
		.insert(itemUnits)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert item_units tidak mengembalikan id');
	return row.id;
}

export async function setItemUnitActive(
	db: DbOrTx,
	itemUnitId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(itemUnits)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(itemUnits.id, itemUnitId));
}

// Hanya yang masih aktif, supaya pengubah terakhir baris yang sudah nonaktif tidak tertimpa.
export async function deactivateUnitsOfItem(db: DbOrTx, itemId: number, updatedBy: string) {
	await db
		.update(itemUnits)
		.set({ isActive: false, updatedBy, updatedAt: new Date() })
		.where(and(eq(itemUnits.itemId, itemId), eq(itemUnits.isActive, true)));
}

// ---- Foto (D-78)

// Tanpa isi foto, supaya halaman detail tidak memuat gambarnya dua kali.
export async function findPhotoMeta(db: DbOrTx, itemId: number) {
	const [row] = await db
		.select({
			contentType: itemPhotos.contentType,
			sizeBytes: itemPhotos.sizeBytes,
			createdAt: itemPhotos.createdAt,
			updatedAt: itemPhotos.updatedAt
		})
		.from(itemPhotos)
		.where(eq(itemPhotos.itemId, itemId));
	return row;
}

export async function findPhoto(db: DbOrTx, itemId: number) {
	const [row] = await db
		.select({ contentType: itemPhotos.contentType, content: itemPhotos.content })
		.from(itemPhotos)
		.where(eq(itemPhotos.itemId, itemId));
	return row;
}

// Satu foto per item: foto baru menggantikan yang lama.
export async function upsertPhoto(
	db: DbOrTx,
	values: { itemId: number; contentType: PhotoContentType; sizeBytes: number; content: Buffer },
	actorUserId: string
) {
	const { contentType, sizeBytes, content } = values;
	await db
		.insert(itemPhotos)
		.values({ ...values, createdBy: actorUserId })
		.onDuplicateKeyUpdate({
			set: { contentType, sizeBytes, content, updatedBy: actorUserId, updatedAt: new Date() }
		});
}

// ---- Harga per perusahaan (D-72)

// Harga yang berlaku adalah baris terakhir per perusahaan dan item.
export async function listCurrentPrices(
	db: DbOrTx,
	filter: { itemIds: number[]; companyIds: string[] | null }
) {
	if (filter.itemIds.length === 0 || filter.companyIds?.length === 0) return [];
	const latest = db
		.select({ id: max(companyItemPrices.id) })
		.from(companyItemPrices)
		.where(
			and(
				inArray(companyItemPrices.itemId, filter.itemIds),
				filter.companyIds ? inArray(companyItemPrices.companyId, filter.companyIds) : undefined
			)
		)
		.groupBy(companyItemPrices.companyId, companyItemPrices.itemId);
	return db
		.select({
			companyId: companyItemPrices.companyId,
			itemId: companyItemPrices.itemId,
			unitPrice: companyItemPrices.unitPrice,
			createdAt: companyItemPrices.createdAt,
			createdByName: user.name
		})
		.from(companyItemPrices)
		.innerJoin(user, eq(user.id, companyItemPrices.createdBy))
		.where(inArray(companyItemPrices.id, latest));
}

export async function insertPrices(
	db: DbOrTx,
	rows: { companyId: string; itemId: number; unitPrice: string; createdBy: string }[]
) {
	if (rows.length === 0) return;
	await db.insert(companyItemPrices).values(rows);
}
