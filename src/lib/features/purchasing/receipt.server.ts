// Dipisah dari service.server.ts supaya seed bisa mencatat penerimaan tanpa koneksi DB dari $app/env.
import { resolveUnitLines } from '#lib/features/catalog/lookup.server.ts';
import { resolveBatches } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE, REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import { centsToDecimal, toCents } from '#lib/money.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { ValidationError } from '#lib/server/errors.ts';
import * as repository from './repository.server.ts';
import type { ReceiptInput } from './schema.ts';

export async function recordReceipt(
	tx: Tx,
	actorUserId: string,
	input: ReceiptInput
): Promise<number> {
	const supplier = await repository.findSupplierById(tx, input.supplierId);
	if (!supplier || !supplier.isActive) {
		throw new ValidationError('Pemasok tidak ditemukan atau nonaktif.');
	}
	const [unitLines, warehouseId] = await Promise.all([
		resolveUnitLines(tx, input.lines),
		requireWarehouseId(tx)
	]);
	const batchLines = await resolveBatches(
		tx,
		unitLines.map((line) => ({ ...line, expiresOn: line.expiresOn || null }))
	);
	const receiptId = await repository.insertReceipt(tx, {
		supplierId: supplier.id,
		invoiceNumber: input.invoiceNumber,
		receivedOn: input.receivedOn,
		note: input.note || null,
		createdBy: actorUserId
	});
	const lines = batchLines.map((line) => ({
		receiptId,
		itemId: line.item.id,
		batchId: line.batchId,
		itemUnitId: line.itemUnit.id,
		unitFactor: line.itemUnit.factor,
		qty: line.qty,
		qtyBase: line.qtyBase,
		unitPrice: centsToDecimal(toCents(line.unitPrice))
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
	return receiptId;
}
