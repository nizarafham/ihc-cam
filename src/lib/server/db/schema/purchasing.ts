import { boolean, date, index, int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { inventoryItems, itemUnits } from './catalog.ts';
import { createdAt, documentNumber, foreignId, primaryId, updatedAt, userId } from './columns.ts';
import { inventoryBatches } from './inventory.ts';

export const suppliers = mysqlTable(
	'suppliers',
	{
		id: primaryId(),
		name: varchar({ length: 255 }).notNull().unique(),
		phone: varchar({ length: 32 }),
		address: varchar({ length: 500 }),
		isActive: boolean().notNull().default(true),
		// NULL untuk baris dari seed (D-77).
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('suppliers_created_by_idx').on(table.createdBy),
		index('suppliers_updated_by_idx').on(table.updatedBy)
	]
);

// Penerimaan final setelah disimpan; koreksi lewat penyesuaian stok. Lokasinya selalu gudang CAM (D-50).
// Tanpa nomor faktur dan harga beli (D-71).
export const purchaseReceipts = mysqlTable(
	'purchase_receipts',
	{
		id: primaryId(),
		number: documentNumber(),
		supplierId: foreignId()
			.notNull()
			.references(() => suppliers.id),
		receivedOn: date({ mode: 'string' }).notNull(),
		note: varchar({ length: 500 }),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('purchase_receipts_supplier_idx').on(table.supplierId),
		index('purchase_receipts_received_on_idx').on(table.receivedOn),
		index('purchase_receipts_created_by_idx').on(table.createdBy)
	]
);

// Satuan dan faktor disimpan sebagai snapshot (FR-INV-031).
export const purchaseReceiptLines = mysqlTable(
	'purchase_receipt_lines',
	{
		id: primaryId(),
		receiptId: foreignId()
			.notNull()
			.references(() => purchaseReceipts.id),
		itemId: foreignId()
			.notNull()
			.references(() => inventoryItems.id),
		batchId: foreignId()
			.notNull()
			.references(() => inventoryBatches.id),
		itemUnitId: foreignId()
			.notNull()
			.references(() => itemUnits.id),
		unitFactor: int({ unsigned: true }).notNull(),
		qty: int({ unsigned: true }).notNull(),
		qtyBase: int({ unsigned: true }).notNull()
	},
	(table) => [
		index('purchase_receipt_lines_receipt_idx').on(table.receiptId),
		index('purchase_receipt_lines_item_idx').on(table.itemId),
		index('purchase_receipt_lines_batch_idx').on(table.batchId),
		index('purchase_receipt_lines_item_unit_idx').on(table.itemUnitId)
	]
);
