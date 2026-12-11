import { boolean, index, int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { createdAt, foreignId, primaryId } from './columns.ts';

// Satuan diatur lewat aplikasi, bukan daftar tetap di kode (D-47).
export const units = mysqlTable('units', {
	id: primaryId(),
	name: varchar({ length: 32 }).notNull().unique(),
	isActive: boolean().notNull().default(true),
	createdAt: createdAt()
});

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
		createdAt: createdAt()
	},
	(table) => [
		index('inventory_items_type_idx').on(table.itemType),
		index('inventory_items_base_unit_idx').on(table.baseUnitId)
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
		createdAt: createdAt()
	},
	(table) => [
		index('item_units_item_idx').on(table.itemId),
		index('item_units_unit_idx').on(table.unitId)
	]
);
