import { boolean, decimal, index, int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, foreignId, primaryId, updatedAt, userId } from './columns.ts';

// Satuan diatur lewat aplikasi, bukan daftar tetap di kode (D-47).
export const units = mysqlTable(
	'units',
	{
		id: primaryId(),
		name: varchar({ length: 32 }).notNull().unique(),
		isActive: boolean().notNull().default(true),
		// NULL untuk baris dari seed (D-77).
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('units_created_by_idx').on(table.createdBy),
		index('units_updated_by_idx').on(table.updatedBy)
	]
);

export const inventoryItems = mysqlTable(
	'inventory_items',
	{
		id: primaryId(),
		itemType: varchar({ length: 32 }).notNull(),
		code: varchar({ length: 32 }).notNull().unique(),
		name: varchar({ length: 255 }).notNull(),
		genericName: varchar({ length: 255 }),
		dosageForm: varchar({ length: 64 }),
		strength: varchar({ length: 64 }),
		category: varchar({ length: 64 }),
		baseUnitId: foreignId()
			.notNull()
			.references(() => units.id),
		requiresBatch: boolean().notNull(),
		isActive: boolean().notNull().default(true),
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('inventory_items_type_idx').on(table.itemType),
		index('inventory_items_base_unit_idx').on(table.baseUnitId),
		index('inventory_items_created_by_idx').on(table.createdBy),
		index('inventory_items_updated_by_idx').on(table.updatedBy)
	]
);

// Faktor ke satuan dasar tidak pernah diedit. Perubahan = nonaktifkan lalu tambah baris baru (D-47).
export const itemUnits = mysqlTable(
	'item_units',
	{
		id: primaryId(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		unitId: foreignId()
			.notNull()
			.references(() => units.id),
		factor: int({ unsigned: true }).notNull(),
		isActive: boolean().notNull().default(true),
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('item_units_item_idx').on(table.itemId),
		index('item_units_unit_idx').on(table.unitId),
		index('item_units_created_by_idx').on(table.createdBy),
		index('item_units_updated_by_idx').on(table.updatedBy)
	]
);

// Harga jual Farmasi CAM ke klinik tiap perusahaan, per satuan dasar item (D-72).
// Tidak pernah diubah: harga baru = baris baru, harga berlaku = baris terakhir per perusahaan dan item.
export const companyItemPrices = mysqlTable(
	'company_item_prices',
	{
		id: primaryId(),
		companyId: varchar({ length: 64 }).notNull(),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		unitPrice: decimal({ precision: 15, scale: 2 }).notNull(),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('company_item_prices_company_item_idx').on(table.companyId, table.itemId),
		index('company_item_prices_item_idx').on(table.itemId),
		index('company_item_prices_created_by_idx').on(table.createdBy)
	]
);
