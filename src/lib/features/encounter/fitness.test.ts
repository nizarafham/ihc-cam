import { describe, expect, it } from 'vitest';
import { currentFitness, WORK_STATUS } from './fitness.ts';

const MCU = {
	encounterId: '4936-2026-03-12',
	mcuDate: '2026-03-12',
	workStatus: WORK_STATUS.TEMPORARY_UNFIT
};

describe('currentFitness (D-65)', () => {
	it('tanpa MCU dan tanpa keputusan IHC, status belum diketahui', () => {
		expect(currentFitness([], [])).toBeNull();
	});

	it('melewati MCU terbaru yang kategorinya belum diisi (D-82)', () => {
		const pending = { encounterId: '4936-2026-11-20', mcuDate: '2026-11-20', workStatus: null };
		expect(currentFitness([pending, MCU], [])).toEqual({
			status: WORK_STATUS.TEMPORARY_UNFIT,
			mcuEncounterId: '4936-2026-03-12'
		});
		expect(currentFitness([pending], [])).toBeNull();
	});

	it('memakai yang lebih baru antara keputusan IHC dan MCU', () => {
		const decided = (date: string) => [
			{ statusAfter: WORK_STATUS.FIT, decidedAt: new Date(`${date}T03:00:00Z`) }
		];
		expect(currentFitness([MCU], decided('2026-04-01'))).toEqual({
			status: WORK_STATUS.FIT,
			mcuEncounterId: null
		});
		expect(currentFitness([MCU], decided('2026-01-01'))?.mcuEncounterId).toBe('4936-2026-03-12');
	});
});
