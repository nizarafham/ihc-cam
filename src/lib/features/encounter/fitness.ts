import { todayInJakarta } from '#lib/dates.ts';
import {
	WORK_STATUS,
	type McuSummary,
	type WorkStatus
} from '#lib/integrations/medicalcitra/types.ts';

export { WORK_STATUS, type WorkStatus };

export const WORK_STATUS_LABEL: Record<WorkStatus, string> = {
	FIT: 'Fit',
	FIT_WITH_RECOMMENDATION: 'Fit dengan rekomendasi',
	TEMPORARY_UNFIT: 'Unfit sementara'
};

export type CurrentFitness = {
	status: WorkStatus;
	// Terisi jika status berasal dari MCU, bukan dari keputusan dokter IHC.
	mcuEncounterId: string | null;
};

// Status yang berlaku sekarang: yang lebih baru antara keputusan dokter IHC dan ringkasan MCU (D-65).
// Kedua daftar urut terbaru di depan.
export function currentFitness(
	summaries: readonly Pick<
		McuSummary,
		'encounterId' | 'mcuDate' | 'workStatus' | 'workStatusAfterFollowUp'
	>[],
	changes: readonly { statusAfter: string; decidedAt: Date }[]
): CurrentFitness | null {
	const [mcu] = summaries;
	const [change] = changes;
	if (change && (!mcu || todayInJakarta(change.decidedAt) >= mcu.mcuDate)) {
		return { status: change.statusAfter as WorkStatus, mcuEncounterId: null };
	}
	if (!mcu) return null;
	return { status: mcu.workStatusAfterFollowUp ?? mcu.workStatus, mcuEncounterId: mcu.encounterId };
}
