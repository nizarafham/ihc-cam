import { addDays } from '#lib/dates.ts';
import { EXPIRY_WARNING_DAYS } from './constants.ts';

export type BatchStock = { batchId: number; expiresOn: string | null; qty: number };
export type Allocation = { batchId: number; qty: number };

// Batch tanpa kedaluwarsa (item tanpa wajib batch) dipakai paling akhir.
function compareExpiry(a: BatchStock, b: BatchStock): number {
	if (a.expiresOn === b.expiresOn) return a.batchId - b.batchId;
	if (a.expiresOn === null) return 1;
	if (b.expiresOn === null) return -1;
	return a.expiresOn < b.expiresOn ? -1 : 1;
}

export function isExpired(expiresOn: string | null, today: string): boolean {
	return expiresOn !== null && expiresOn < today;
}

// Tanggal terakhir yang sudah perlu diperingatkan (D-86).
export const expiryWarningUntil = (today: string) => addDays(today, EXPIRY_WARNING_DAYS);

export function isExpiringSoon(expiresOn: string | null, today: string): boolean {
	if (expiresOn === null || isExpired(expiresOn, today)) return false;
	return expiresOn <= expiryWarningUntil(today);
}

// FEFO: kedaluwarsa paling dulu keluar paling dulu. Batch yang sudah kedaluwarsa dilewati (D-48).
// `today` berformat YYYY-MM-DD di Asia/Jakarta.
export function allocateFefo(
	stock: readonly BatchStock[],
	qty: number,
	today: string
): { allocations: Allocation[]; shortfall: number } {
	const usable = stock
		.filter((batch) => batch.qty > 0 && !isExpired(batch.expiresOn, today))
		.sort(compareExpiry);

	const allocations: Allocation[] = [];
	let remaining = qty;
	for (const batch of usable) {
		if (remaining === 0) break;
		const take = Math.min(batch.qty, remaining);
		allocations.push({ batchId: batch.batchId, qty: take });
		remaining -= take;
	}
	return { allocations, shortfall: remaining };
}
