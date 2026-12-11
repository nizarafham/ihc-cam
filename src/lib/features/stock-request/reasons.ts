import type { Allocation } from '#lib/features/inventory/fefo.ts';
import { REVIEW_DECISION, type ReviewDecision } from './constants.ts';

export type ReviewLine = { qtyRequestedBase: number; qtyApprovedBase: number };

// AC-INV-11: alasan wajib jika ditolak atau ada item yang disetujui kurang dari yang diminta.
export function reviewNeedsReason(decision: ReviewDecision, lines: readonly ReviewLine[]): boolean {
	if (decision === REVIEW_DECISION.REJECT) return true;
	return lines.some((line) => line.qtyApprovedBase < line.qtyRequestedBase);
}

export type ShipmentPlan = {
	qtyApprovedBase: number;
	proposal: readonly Allocation[];
	allocations: readonly Allocation[];
};

const allocationKey = (allocations: readonly Allocation[]) =>
	allocations
		.filter((allocation) => allocation.qty > 0)
		.map((allocation) => `${allocation.batchId}:${allocation.qty}`)
		.sort()
		.join(',');

const totalOf = (allocations: readonly Allocation[]) =>
	allocations.reduce((sum, allocation) => sum + allocation.qty, 0);

// D-48: alasan wajib jika batch atau jumlah yang dikirim berbeda dari usulan FEFO,
// atau jumlah kirim kurang dari yang disetujui.
export function shipmentNeedsReason(plans: readonly ShipmentPlan[]): boolean {
	return plans.some(
		(plan) =>
			allocationKey(plan.allocations) !== allocationKey(plan.proposal) ||
			totalOf(plan.allocations) < plan.qtyApprovedBase
	);
}
