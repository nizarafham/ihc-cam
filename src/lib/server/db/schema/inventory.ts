import { date, index, int, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { clinics } from './account.ts';
import { user } from './auth.ts';
import { inventoryItems } from './catalog.ts';
import { createdAt, foreignId, primaryId, updatedAt, userId } from './columns.ts';

// Gudang farmasi CAM (clinic_id NULL) dan satu lokasi per klinik IHC (D-41).
// Nama lokasi klinik diambil dari tabel clinics supaya tidak basi saat klinik diganti namanya.
export const inventoryLocations = mysqlTable(
	'inventory_locations',
	{
		id: primaryId(),
		kind: varchar({ length: 32 }).notNull(),
		clinicId: foreignId()
			.unique()
			.references(() => clinics.id),
		// NULL untuk gudang dari migrasi dan klinik dari seed (D-77).
		createdBy: userId().references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('inventory_locations_kind_idx').on(table.kind),
		index('inventory_locations_created_by_idx').on(table.createdBy)
	]
);

// Item tanpa wajib batch memakai satu baris dengan batch_number '' (D-48), supaya batch_id
// di ledger dan saldo tidak pernah NULL dan unique saldo tetap ditegakkan DB.
export const inventoryBatches = mysqlTable(
	'inventory_batches',
	{
		id: primaryId(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		batchNumber: varchar({ length: 64 }).notNull(),
		expiresOn: date({ mode: 'string' }),
		createdAt: createdAt()
	},
	(table) => [
		uniqueIndex('inventory_batches_item_batch_uq').on(table.itemId, table.batchNumber),
		index('inventory_batches_expires_on_idx').on(table.expiresOn)
	]
);

// Sumber kebenaran stok (BR-018). Hanya ditulis lewat postLedger.
export const inventoryLedger = mysqlTable(
	'inventory_ledger',
	{
		id: primaryId(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		locationId: foreignId()
			.notNull()
			.references(() => inventoryLocations.id),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		qtyDelta: int().notNull(),
		txnType: varchar({ length: 32 }).notNull(),
		referenceType: varchar({ length: 32 }),
		referenceId: foreignId(),
		reason: varchar({ length: 500 }),
		actorUserId: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('inventory_ledger_location_item_idx').on(table.locationId, table.itemId),
		index('inventory_ledger_item_idx').on(table.itemId),
		index('inventory_ledger_batch_idx').on(table.batchId),
		index('inventory_ledger_reference_idx').on(table.referenceType, table.referenceId),
		index('inventory_ledger_actor_idx').on(table.actorUserId),
		index('inventory_ledger_created_at_idx').on(table.createdAt)
	]
);

export const inventoryBalances = mysqlTable(
	'inventory_balances',
	{
		id: primaryId(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		locationId: foreignId()
			.notNull()
			.references(() => inventoryLocations.id),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		qty: int().notNull().default(0)
	},
	(table) => [
		uniqueIndex('inventory_balances_key_uq').on(table.locationId, table.itemId, table.batchId),
		index('inventory_balances_item_idx').on(table.itemId),
		index('inventory_balances_batch_idx').on(table.batchId)
	]
);

// Stok minimum per item per lokasi, jadi setiap klinik bisa berbeda (D-54).
export const stockMinimums = mysqlTable(
	'stock_minimums',
	{
		id: primaryId(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		locationId: foreignId()
			.notNull()
			.references(() => inventoryLocations.id),
		minQty: int({ unsigned: true }).notNull(),
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		uniqueIndex('stock_minimums_location_item_uq').on(table.locationId, table.itemId),
		index('stock_minimums_item_idx').on(table.itemId),
		index('stock_minimums_created_by_idx').on(table.createdBy),
		index('stock_minimums_updated_by_idx').on(table.updatedBy)
	]
);
