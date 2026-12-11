import { describe, expect, it } from 'vitest';
import { currentFitness, WORK_STATUS } from './fitness.ts';

const MCU = {
	encounterId: 'ENC-1',
	mcuDate: '2026-03-12',
	workStatus: WORK_STATUS.TEMPORARY_UNFIT,
	workStatusAfterFollowUp: null
};

describe('currentFitness (D-65)', () => {
	it('tanpa MCU dan tanpa keputusan IHC, status belum diketahui', () => {
		expect(currentFitness([], [])).toBeNull();
	});

	it('memakai status setelah follow-up dari MCU jika ada', () => {
		const followedUp = { ...MCU, workStatusAfterFollowUp: WORK_STATUS.FIT };
		expect(currentFitness([MCU], [])?.status).toBe(WORK_STATUS.TEMPORARY_UNFIT);
		expect(currentFitness([followedUp], [])).toEqual({
			status: WORK_STATUS.FIT,
			mcuEncounterId: 'ENC-1'
		});
	});

	it('memakai yang lebih baru antara keputusan IHC dan MCU', () => {
		const decided = (date: string) => [
			{ statusAfter: WORK_STATUS.FIT, decidedAt: new Date(`${date}T03:00:00Z`) }
		];
		expect(currentFitness([MCU], decided('2026-04-01'))).toEqual({
			status: WORK_STATUS.FIT,
			mcuEncounterId: null
		});
		expect(currentFitness([MCU], decided('2026-01-01'))?.mcuEncounterId).toBe('ENC-1');
	});
});
