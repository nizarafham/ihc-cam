import {
	datetime,
	decimal,
	foreignKey,
	index,
	int,
	mysqlTable,
	varchar
} from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { inventoryItems, itemUnits } from './catalog.ts';
import { createdAt, documentNumber, foreignId, primaryId, userId } from './columns.ts';
import { inventoryBatches, inventoryLocations } from './inventory.ts';

// Permintaan stok klinik ke Farmasi CAM (D-42, D-43). Status hanya berubah lewat fungsi transisi.
export const stockRequests = mysqlTable(
	'stock_requests',
	{
		id: primaryId(),
		number: documentNumber(),
		locationId: foreignId()
			.notNull()
			.references(() => inventoryLocations.id),
		status: varchar({ length: 32 }).notNull(),
		note: varchar({ length: 500 }),
		requestedBy: userId()
			.notNull()
			.references(() => user.id),
		requestedAt: createdAt(),
		reviewedBy: userId().references(() => user.id),
		reviewedAt: datetime({ fsp: 3 }),
		reviewReason: varchar({ length: 500 }),
		shippedBy: userId().references(() => user.id),
		shippedAt: datetime({ fsp: 3 }),
		shipReason: varchar({ length: 500 }),
		receivedBy: userId().references(() => user.id),
		receivedAt: datetime({ fsp: 3 })
	},
	(table) => [
		index('stock_requests_location_status_idx').on(table.locationId, table.status),
		index('stock_requests_status_idx').on(table.status),
		index('stock_requests_requested_by_idx').on(table.requestedBy),
		index('stock_requests_reviewed_by_idx').on(table.reviewedBy),
		index('stock_requests_shipped_by_idx').on(table.shippedBy),
		index('stock_requests_received_by_idx').on(table.receivedBy),
		index('stock_requests_requested_at_idx').on(table.requestedAt)
	]
);

export const stockRequestItems = mysqlTable(
	'stock_request_items',
	{
		id: primaryId(),
		requestId: foreignId()
			.notNull()
			.references(() => stockRequests.id),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		itemUnitId: foreignId()
			.notNull()
			.references(() => itemUnits.id),
		unitFactor: int({ unsigned: true }).notNull(),
		qtyRequested: int({ unsigned: true }).notNull(),
		qtyRequestedBase: int({ unsigned: true }).notNull(),
		qtyApprovedBase: int({ unsigned: true })
	},
	(table) => [
		index('stock_request_items_request_idx').on(table.requestId),
		index('stock_request_items_item_idx').on(table.itemId),
		index('stock_request_items_item_unit_idx').on(table.itemUnitId)
	]
);

// Satu baris per batch yang dikirim. Penerimaan dikonfirmasi per baris supaya ledger klinik akurat per batch.
// unit_price: snapshot harga perusahaan per satuan dasar saat dikirim (D-72); NULL untuk kiriman sebelum D-72.
export const stockRequestShipments = mysqlTable(
	'stock_request_shipments',
	{
		id: primaryId(),
		requestItemId: foreignId().notNull(),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		qtyShippedBase: int({ unsigned: true }).notNull(),
		qtyReceivedBase: int({ unsigned: true }),
		unitPrice: decimal({ precision: 15, scale: 2 })
	},
	(table) => [
		// Nama otomatis Drizzle melebihi batas 64 karakter MySQL.
		foreignKey({
			name: 'stock_request_shipments_request_item_fk',
			columns: [table.requestItemId],
			foreignColumns: [stockRequestItems.id]
		}),
		index('stock_request_shipments_request_item_idx').on(table.requestItemId),
		index('stock_request_shipments_batch_idx').on(table.batchId)
	]
);
