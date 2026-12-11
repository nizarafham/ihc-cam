import { datetime, decimal, index, int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { inventoryItems, itemUnits } from './catalog.ts';
import { createdAt, foreignId, primaryId, userId } from './columns.ts';
import { ihcEncounters } from './encounter.ts';
import { inventoryBatches } from './inventory.ts';

// Obat atau BHP yang diberikan ke pasien (D-68). Pembatalan mengisi kolom cancelled_*; baris tidak dihapus.
export const dispensings = mysqlTable(
	'dispensings',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		itemUnitId: foreignId()
			.notNull()
			.references(() => itemUnits.id),
		unitFactor: int({ unsigned: true }).notNull(),
		qty: int({ unsigned: true }).notNull(),
		instructions: varchar({ length: 500 }),
		givenBy: userId()
			.notNull()
			.references(() => user.id),
		givenAt: createdAt(),
		cancelledBy: userId().references(() => user.id),
		cancelledAt: datetime({ fsp: 3 }),
		cancelReason: varchar({ length: 500 })
	},
	(table) => [
		index('dispensings_encounter_idx').on(table.encounterId),
		index('dispensings_item_idx').on(table.itemId),
		index('dispensings_item_unit_idx').on(table.itemUnitId),
		index('dispensings_given_by_idx').on(table.givenBy),
		index('dispensings_cancelled_by_idx').on(table.cancelledBy)
	]
);

// Snapshot harga beli terakhir batch saat diberikan, apa adanya per satuan beli (D-49).
// NULL jika batch tidak pernah dibeli, misalnya berasal dari stok awal.
export const dispensingBatches = mysqlTable(
	'dispensing_batches',
	{
		id: primaryId(),
		dispensingId: foreignId()
			.notNull()
			.references(() => dispensings.id),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		qtyBase: int({ unsigned: true }).notNull(),
		purchaseUnitPrice: decimal({ precision: 15, scale: 2 }),
		purchaseUnitFactor: int({ unsigned: true })
	},
	(table) => [
		index('dispensing_batches_dispensing_idx').on(table.dispensingId),
		index('dispensing_batches_batch_idx').on(table.batchId)
	]
);
