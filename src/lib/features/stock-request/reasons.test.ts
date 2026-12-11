import { describe, expect, it } from 'vitest';
import { canTransition, REVIEW_DECISION, STOCK_REQUEST_STATUS } from './constants.ts';
import { reviewNeedsReason, shipmentNeedsReason } from './reasons.ts';

describe('peta transisi permintaan stok', () => {
	it('hanya mengizinkan alur ajukan → setujui/tolak → kirim → terima', () => {
		expect(canTransition(STOCK_REQUEST_STATUS.SUBMITTED, STOCK_REQUEST_STATUS.APPROVED)).toBe(true);
		expect(canTransition(STOCK_REQUEST_STATUS.SUBMITTED, STOCK_REQUEST_STATUS.REJECTED)).toBe(true);
		expect(canTransition(STOCK_REQUEST_STATUS.APPROVED, STOCK_REQUEST_STATUS.SHIPPED)).toBe(true);
		expect(canTransition(STOCK_REQUEST_STATUS.SHIPPED, STOCK_REQUEST_STATUS.RECEIVED)).toBe(true);

		expect(canTransition(STOCK_REQUEST_STATUS.SUBMITTED, STOCK_REQUEST_STATUS.SHIPPED)).toBe(false);
		expect(canTransition(STOCK_REQUEST_STATUS.REJECTED, STOCK_REQUEST_STATUS.APPROVED)).toBe(false);
		expect(canTransition(STOCK_REQUEST_STATUS.RECEIVED, STOCK_REQUEST_STATUS.SHIPPED)).toBe(false);
	});
});

describe('reviewNeedsReason (AC-INV-11)', () => {
	const full = { qtyRequestedBase: 100, qtyApprovedBase: 100 };
	const partial = { qtyRequestedBase: 100, qtyApprovedBase: 60 };

	it('mewajibkan alasan saat menolak', () => {
		expect(reviewNeedsReason(REVIEW_DECISION.REJECT, [full])).toBe(true);
	});

	it('mewajibkan alasan saat ada item disetujui sebagian', () => {
		expect(reviewNeedsReason(REVIEW_DECISION.APPROVE, [full, partial])).toBe(true);
	});

	it('tidak mewajibkan alasan saat semua disetujui penuh', () => {
		expect(reviewNeedsReason(REVIEW_DECISION.APPROVE, [full])).toBe(false);
	});
});

describe('shipmentNeedsReason (D-48)', () => {
	const proposal = [
		{ batchId: 1, qty: 30 },
		{ batchId: 2, qty: 70 }
	];

	it('tidak mewajibkan alasan jika sama dengan usulan FEFO, urutan baris tidak berpengaruh', () => {
		expect(
			shipmentNeedsReason([
				{ qtyApprovedBase: 100, proposal, allocations: [...proposal].reverse() }
			])
		).toBe(false);
	});

	it('mewajibkan alasan jika batch berbeda dari usulan', () => {
		expect(
			shipmentNeedsReason([
				{ qtyApprovedBase: 100, proposal, allocations: [{ batchId: 2, qty: 100 }] }
			])
		).toBe(true);
	});

	it('mewajibkan alasan jika jumlah kirim kurang dari yang disetujui', () => {
		expect(shipmentNeedsReason([{ qtyApprovedBase: 120, proposal, allocations: proposal }])).toBe(
			true
		);
	});
});
