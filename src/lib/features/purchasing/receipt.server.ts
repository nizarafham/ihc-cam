// Dipisah dari service.server.ts supaya seed bisa mencatat penerimaan tanpa koneksi DB dari $app/env.
import { resolveUnitLines } from '#lib/features/catalog/lookup.server.ts';
import { resolveBatches } from '#lib/features/inventory/batch.server.ts';
import {
	LEDGER_TXN_TYPE,
	REFERENCE_TYPE,
	WAREHOUSE_CODE
} from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	DOCUMENT_PREFIX,
	nextDocumentNumber,
	type CreatedDocument
} from '#lib/server/document-number.ts';
import { ValidationError } from '#lib/server/errors.ts';
import * as repository from './repository.server.ts';
import type { ReceiptInput } from './schema.ts';

export async function recordReceipt(
	tx: Tx,
	actorUserId: string,
	input: ReceiptInput
): Promise<CreatedDocument> {
	const supplier = await repository.findSupplierById(tx, input.supplierId);
	if (!supplier || !supplier.isActive) {
		throw new ValidationError('Pemasok tidak ditemukan atau nonaktif.');
	}
	const [unitLines, warehouseId] = await Promise.all([
		resolveUnitLines(tx, input.lines),
		requireWarehouseId(tx)
	]);
	// Penerimaan tidak mencatat nomor batch; stok item ber-batch dikelompokkan per kedaluwarsa (D-71).
	const batchLines = await resolveBatches(
		tx,
		unitLines.map((line) => ({ ...line, batchNumber: '', expiresOn: line.expiresOn || null }))
	);
	// Penerimaan selalu di gudang farmasi CAM, jadi kodenya kode gudang (D-79).
	const now = new Date();
	const number = await nextDocumentNumber(
		tx,
		DOCUMENT_PREFIX.PURCHASE_RECEIPT,
		WAREHOUSE_CODE,
		now
	);
	const receiptId = await repository.insertReceipt(tx, {
		number,
		supplierId: supplier.id,
		receivedOn: input.receivedOn,
		note: input.note || null,
		createdBy: actorUserId,
		createdAt: now
	});
	const lines = batchLines.map((line) => ({
		receiptId,
		itemId: line.item.id,
		batchId: line.batchId,
		itemUnitId: line.itemUnit.id,
		unitFactor: line.itemUnit.factor,
		qty: line.qty,
		qtyBase: line.qtyBase
	}));
	await repository.insertReceiptLines(tx, lines);
	await postLedger(
		tx,
		lines.map((line) => ({
			locationId: warehouseId,
			itemId: line.itemId,
			batchId: line.batchId,
			qtyDelta: line.qtyBase,
			txnType: LEDGER_TXN_TYPE.PURCHASE_RECEIPT,
			referenceType: REFERENCE_TYPE.PURCHASE_RECEIPT,
			referenceId: receiptId,
			reason: null,
			actorUserId
		}))
	);
	return { id: receiptId, number };
}
