import {
	boolean,
	date,
	decimal,
	index,
	int,
	mysqlTable,
	uniqueIndex,
	varchar
} from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { inventoryItems, itemUnits } from './catalog.ts';
import { createdAt, foreignId, primaryId, userId } from './columns.ts';
import { inventoryBatches } from './inventory.ts';

export const suppliers = mysqlTable('suppliers', {
	id: primaryId(),
	name: varchar({ length: 255 }).notNull().unique(),
	phone: varchar({ length: 32 }),
	address: varchar({ length: 500 }),
	isActive: boolean().notNull().default(true),
	createdAt: createdAt()
});

// Penerimaan final setelah disimpan; koreksi lewat penyesuaian stok. Lokasinya selalu gudang CAM (D-50).
// Unique pemasok + nomor faktur mencegah faktur yang sama dicatat dua kali.
export const purchaseReceipts = mysqlTable(
	'purchase_receipts',
	{
		id: primaryId(),
		supplierId: foreignId()
			.notNull()
			.references(() => suppliers.id),
		invoiceNumber: varchar({ length: 64 }).notNull(),
		receivedOn: date({ mode: 'string' }).notNull(),
		note: varchar({ length: 500 }),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		uniqueIndex('purchase_receipts_supplier_invoice_uq').on(table.supplierId, table.invoiceNumber),
		index('purchase_receipts_received_on_idx').on(table.receivedOn),
		index('purchase_receipts_created_by_idx').on(table.createdBy)
	]
);

// Satuan dan faktor disimpan sebagai snapshot (FR-INV-031). Harga per satuan input (D-49).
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
		qtyBase: int({ unsigned: true }).notNull(),
		unitPrice: decimal({ precision: 15, scale: 2 }).notNull()
	},
	(table) => [
		index('purchase_receipt_lines_receipt_idx').on(table.receiptId),
		index('purchase_receipt_lines_item_idx').on(table.itemId),
		index('purchase_receipt_lines_batch_idx').on(table.batchId),
		index('purchase_receipt_lines_item_unit_idx').on(table.itemUnitId)
	]
);
