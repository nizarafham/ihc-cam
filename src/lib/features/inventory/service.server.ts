import { companyFilterOf } from '#lib/features/account/grants.ts';
import {
	loadItems,
	resolveUnitLines,
	type ItemForUse
} from '#lib/features/catalog/lookup.server.ts';
import { photoVersion } from '#lib/features/catalog/photo.server.ts';
import { listItemOptions } from '#lib/features/catalog/service.server.ts';
import { todayInJakarta } from '#lib/dates.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { resolveBatch } from './batch.server.ts';
import {
	AUDIT_ACTION,
	AUDIT_ENTITY,
	LOCATION_KIND,
	NO_BATCH,
	WAREHOUSE_NAME,
	type StockCondition
} from './constants.ts';
import { isExpired } from './fefo.ts';
import { postLedger } from './ledger.server.ts';
import { canAccessLocation, findAccessibleLocation, locationName } from './location.server.ts';
import * as repository from './repository.server.ts';
import { ADJUSTMENT_DIRECTION, type AdjustmentInput, type StockMinimumInput } from './schema.ts';

export type LocationOption = {
	id: number;
	name: string;
	kind: string;
	companyId: string | null;
};

// Lokasi yang boleh diakses actor: semua untuk role global, klinik dalam scope untuk role klinik.
export async function listLocations(actor: Actor): Promise<LocationOption[]> {
	const filter = companyFilterOf(actor.grants);
	const rows = await repository.listLocations(db, {
		companyIds: filter.all ? null : filter.companyIds
	});
	return rows
		.filter((row) => canAccessLocation(actor.grants, row))
		.map((row) => ({
			id: row.id,
			name: locationName(row),
			kind: row.kind,
			companyId: row.companyId
		}));
}

// Lokasi di luar akses dijawab 404, sama seperti data yang tidak ada (ERR-17).
function pickLocation(locations: LocationOption[], locationId: number | undefined) {
	if (locationId === undefined) return locations[0];
	const location = locations.find((option) => option.id === locationId);
	if (!location) throw new NotFoundError();
	return location;
}

export async function getStock(
	actor: Actor,
	query: {
		locationId?: number;
		search: string;
		condition: StockCondition | null;
		below: number | null;
		paging: Paging;
	}
) {
	const locations = await listLocations(actor);
	const location = pickLocation(locations, query.locationId);
	if (!location) return { locations, location: null, rows: [], total: 0 };

	const filter = {
		locationId: location.id,
		search: query.search,
		condition: query.condition,
		below: query.below
	};
	const [rows, total] = await Promise.all([
		repository.listStock(db, { ...filter, ...listWindow(query.paging) }),
		repository.countStock(db, filter)
	]);
	const batches = await repository.listBatchStock(
		db,
		location.id,
		rows.map((row) => row.itemId)
	);
	const today = todayInJakarta();
	return {
		locations,
		location,
		total,
		rows: rows.map(({ photoCreatedAt, photoUpdatedAt, ...row }) => ({
			...row,
			photoVersion: photoVersion({ createdAt: photoCreatedAt, updatedAt: photoUpdatedAt }),
			isLow: row.isActive && row.minQty !== null && row.qty < row.minQty,
			batches: batches
				.filter((batch) => batch.itemId === row.itemId)
				.map((batch) => ({ ...batch, isExpired: isExpired(batch.expiresOn, today) }))
		}))
	};
}

export async function getLedger(
	actor: Actor,
	query: ListQuery & { locationId?: number; itemId?: number }
) {
	const locations = await listLocations(actor);
	if (query.locationId !== undefined) pickLocation(locations, query.locationId);
	const locationIds = query.locationId
		? [query.locationId]
		: locations.map((location) => location.id);
	if (locationIds.length === 0) return { locations, entries: [], total: 0 };

	const filter = { locationIds, itemId: query.itemId ?? null, range: query.range };
	const [rows, total] = await Promise.all([
		repository.listLedger(db, { ...filter, ...listWindow(query.paging) }),
		repository.countLedger(db, filter)
	]);
	return { locations, entries: withLocationName(locations, rows), total };
}

function withLocationName<T extends { locationId: number }>(
	locations: LocationOption[],
	rows: T[]
) {
	const names = new Map(locations.map((location) => [location.id, location.name]));
	return rows.map((row) => ({ ...row, locationName: names.get(row.locationId) ?? '-' }));
}

// Batch bersaldo di lokasi yang boleh diakses actor; di luar akses dijawab 404.
export async function getLocationBatches(actor: Actor, locationId: number) {
	const location = await findAccessibleLocation(db, actor.grants, locationId);
	const batches = await repository.listLocationBatches(db, location.id);
	const today = todayInJakarta();
	return batches.map((batch) => ({ ...batch, isExpired: isExpired(batch.expiresOn, today) }));
}

// Stok menipis dihitung langsung dari saldo dan stok minimum, tanpa tabel notifikasi (D-54).
export async function getLowStock(actor: Actor, paging: Paging) {
	const locations = await listLocations(actor);
	const locationIds = locations.map((location) => location.id);
	if (locationIds.length === 0) return { rows: [], total: 0 };
	const [rows, total] = await Promise.all([
		repository.listLowStock(db, { locationIds, ...listWindow(paging) }),
		repository.countLowStock(db, locationIds)
	]);
	return { rows: withLocationName(locations, rows), total };
}

export async function countLowStock(): Promise<number> {
	return repository.countLowStock(db, null);
}

// Stok menipis di klinik dalam scope actor, untuk beranda klinik (D-76).
export async function countClinicLowStock(actor: Actor): Promise<number> {
	const locations = await listLocations(actor);
	const clinicIds = locations
		.filter((location) => location.kind === LOCATION_KIND.CLINIC)
		.map((location) => location.id);
	if (clinicIds.length === 0) return 0;
	return repository.countLowStock(db, clinicIds);
}

// ---- Stok minimum per item per lokasi (D-54)

// Gudang hanya untuk role global, sama seperti canAccessLocation (D-44).
export async function listItemMinimumPage(
	actor: Actor,
	itemId: number,
	{ search, paging }: { search: string; paging: Paging }
) {
	const scope = companyFilterOf(actor.grants);
	const filter = {
		itemId,
		includeWarehouse:
			scope.all && WAREHOUSE_NAME.toLowerCase().includes(search.trim().toLowerCase()),
		companyIds: scope.all ? null : scope.companyIds,
		search
	};
	const [rows, total] = await Promise.all([
		repository.listMinimumLocationPage(db, { ...filter, ...listWindow(paging) }),
		repository.countMinimumLocations(db, filter)
	]);
	const minimums = rows.map((row) => ({
		id: row.id,
		name: locationName(row),
		minQty: row.minQty
	}));
	return { minimums, total };
}

export async function setStockMinimum(
	actor: Actor,
	itemId: number,
	input: StockMinimumInput,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [location, items] = await Promise.all([
			findAccessibleLocation(tx, actor.grants, input.locationId),
			loadItems(tx, [itemId])
		]);
		if (!items.has(itemId)) throw new NotFoundError();
		const before = await repository.findMinimum(tx, itemId, location.id);
		await repository.upsertMinimum(
			tx,
			{ itemId, locationId: location.id, minQty: input.minQty },
			actor.userId
		);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.STOCK_MINIMUM_SET,
			entityType: AUDIT_ENTITY.STOCK_MINIMUM,
			entityId: `${itemId}:${location.id}`,
			companyId: location.companyId,
			before: before === undefined ? null : { minQty: before },
			after: { minQty: input.minQty }
		});
	});
}

// ---- Stok awal dan penyesuaian (D-58)

export async function getAdjustmentContext(
	actor: Actor,
	query: { locationId?: number; itemId?: number }
) {
	const [locations, items] = await Promise.all([listLocations(actor), listItemOptions()]);
	const location =
		query.locationId === undefined ? null : pickLocation(locations, query.locationId);
	const item =
		query.itemId === undefined ? null : items.find((option) => option.id === query.itemId);
	if (item === undefined) throw new NotFoundError();
	const batches =
		location && item ? await repository.listBatchStock(db, location.id, [item.id]) : [];
	return { locations, items, location: location ?? null, item, batches };
}

async function outgoingBatch(tx: Tx, item: ItemForUse, batchId: number): Promise<number> {
	if (!item.requiresBatch) {
		return resolveBatch(tx, { item, batchNumber: NO_BATCH, expiresOn: null });
	}
	const [batch] = await repository.selectBatchesByIds(tx, [batchId]);
	if (!batch || batch.itemId !== item.id) {
		throw new ValidationError('Pilih batch yang akan dikurangi.');
	}
	return batch.id;
}

// Pergerakan stok tercatat di ledger beserta pelaku dan alasan, jadi tidak perlu entri audit terpisah.
export async function postAdjustment(actor: Actor, input: AdjustmentInput) {
	const isIncoming = input.direction === ADJUSTMENT_DIRECTION.IN;
	await db.transaction(async (tx) => {
		await findAccessibleLocation(tx, actor.grants, input.locationId);
		const [line] = await resolveUnitLines(
			tx,
			[{ itemId: input.itemId, itemUnitId: input.itemUnitId, qty: input.qty }],
			{ allowInactiveItems: !isIncoming }
		);
		if (!line) throw new Error('resolveUnitLines tidak mengembalikan baris');
		const batchId = isIncoming
			? await resolveBatch(tx, {
					item: line.item,
					batchNumber: input.batchNumber,
					expiresOn: input.expiresOn || null
				})
			: await outgoingBatch(tx, line.item, input.batchId);

		await postLedger(tx, [
			{
				locationId: input.locationId,
				itemId: line.item.id,
				batchId,
				qtyDelta: isIncoming ? line.qtyBase : -line.qtyBase,
				txnType: input.txnType,
				referenceType: null,
				referenceId: null,
				reason: input.reason,
				actorUserId: actor.userId
			}
		]);
	});
}
