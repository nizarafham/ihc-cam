import { describe, expect, it } from 'vitest';
import { ENCOUNTER_STATUS } from './constants.ts';
import { visitDurations } from './durations.ts';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 11, 1, minute));
const minutes = (value: number) => value * 60_000;

describe('visitDurations (FR-IHC-032, AC-IHC-08)', () => {
	it('memisahkan konsultasi awal, observasi, dan total', () => {
		const result = visitDurations(
			{ startedAt: at(0), endedAt: at(60) },
			[
				{ toStatus: ENCOUNTER_STATUS.IN_NURSING, createdAt: at(0) },
				{ toStatus: ENCOUNTER_STATUS.WAITING_DOCTOR, createdAt: at(5) },
				{ toStatus: ENCOUNTER_STATUS.WITH_DOCTOR, createdAt: at(10) },
				{ toStatus: ENCOUNTER_STATUS.OBSERVATION, createdAt: at(22) },
				{ toStatus: ENCOUNTER_STATUS.WITH_DOCTOR, createdAt: at(52) },
				{ toStatus: ENCOUNTER_STATUS.FINISHED, createdAt: at(60) }
			],
			at(90)
		);
		expect(result).toEqual({
			totalMs: minutes(60),
			firstConsultationMs: minutes(12),
			observationMs: minutes(30)
		});
	});

	it('ambil alih dokter tidak memutus konsultasi awal', () => {
		const result = visitDurations(
			{ startedAt: at(0), endedAt: at(30) },
			[
				{ toStatus: ENCOUNTER_STATUS.IN_NURSING, createdAt: at(0) },
				{ toStatus: ENCOUNTER_STATUS.WITH_DOCTOR, createdAt: at(5) },
				{ toStatus: ENCOUNTER_STATUS.WITH_DOCTOR, createdAt: at(15) },
				{ toStatus: ENCOUNTER_STATUS.FINISHED, createdAt: at(30) }
			],
			at(30)
		);
		expect(result.firstConsultationMs).toBe(minutes(25));
	});

	it('observasi yang masih berjalan dihitung sampai sekarang (AC-22)', () => {
		const result = visitDurations(
			{ startedAt: at(0), endedAt: null },
			[
				{ toStatus: ENCOUNTER_STATUS.IN_NURSING, createdAt: at(0) },
				{ toStatus: ENCOUNTER_STATUS.WITH_DOCTOR, createdAt: at(1) },
				{ toStatus: ENCOUNTER_STATUS.OBSERVATION, createdAt: at(10) }
			],
			at(45)
		);
		expect(result).toEqual({
			totalMs: minutes(45),
			firstConsultationMs: minutes(9),
			observationMs: minutes(35)
		});
	});

	it('kunjungan tanpa dokter hanya punya total', () => {
		const result = visitDurations(
			{ startedAt: at(0), endedAt: at(20) },
			[
				{ toStatus: ENCOUNTER_STATUS.IN_NURSING, createdAt: at(0) },
				{ toStatus: ENCOUNTER_STATUS.FINISHED, createdAt: at(20) }
			],
			at(20)
		);
		expect(result).toEqual({
			totalMs: minutes(20),
			firstConsultationMs: null,
			observationMs: null
		});
	});
});
