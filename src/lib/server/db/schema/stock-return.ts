import { datetime, index, int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { inventoryItems } from './catalog.ts';
import { createdAt, documentNumber, foreignId, primaryId, userId } from './columns.ts';
import { inventoryBatches, inventoryLocations } from './inventory.ts';

// Retur kelebihan stok klinik ke gudang CAM (D-56).
export const stockReturns = mysqlTable(
	'stock_returns',
	{
		id: primaryId(),
		number: documentNumber(),
		locationId: foreignId()
			.notNull()
			.references(() => inventoryLocations.id),
		status: varchar({ length: 32 }).notNull(),
		reason: varchar({ length: 500 }).notNull(),
		sentBy: userId()
			.notNull()
			.references(() => user.id),
		sentAt: createdAt(),
		receivedBy: userId().references(() => user.id),
		receivedAt: datetime({ fsp: 3 })
	},
	(table) => [
		index('stock_returns_location_status_idx').on(table.locationId, table.status),
		index('stock_returns_status_idx').on(table.status),
		index('stock_returns_sent_by_idx').on(table.sentBy),
		index('stock_returns_received_by_idx').on(table.receivedBy),
		index('stock_returns_sent_at_idx').on(table.sentAt)
	]
);

export const stockReturnLines = mysqlTable(
	'stock_return_lines',
	{
		id: primaryId(),
		returnId: foreignId()
			.notNull()
			.references(() => stockReturns.id),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		qtySentBase: int({ unsigned: true }).notNull(),
		qtyReceivedBase: int({ unsigned: true })
	},
	(table) => [
		index('stock_return_lines_return_idx').on(table.returnId),
		index('stock_return_lines_item_idx').on(table.itemId),
		index('stock_return_lines_batch_idx').on(table.batchId)
	]
);
