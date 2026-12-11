import { describe, expect, it } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { canTransition, ENCOUNTER_STATUS } from './constants.ts';
import { encounterPermissions } from './permissions.ts';

const NURSE = { userId: 'perawat', roles: [ROLE.NURSE] };
const DOCTOR = { userId: 'dokter', roles: [ROLE.DOCTOR] };
const OTHER_DOCTOR = { userId: 'dokter-lain', roles: [ROLE.DOCTOR] };
const VIEWER = { userId: 'superadmin', roles: [] };

describe('peta transisi kunjungan', () => {
	it('observasi tidak bisa langsung selesai (BR-016, AC-22)', () => {
		expect(
			canTransition(ENCOUNTER_STATUS.OBSERVATION, ENCOUNTER_STATUS.FINISHED, [ROLE.DOCTOR])
		).toBe(false);
	});

	it('kunjungan yang sudah selesai atau batal tidak berubah lagi', () => {
		for (const from of [ENCOUNTER_STATUS.FINISHED, ENCOUNTER_STATUS.CANCELLED]) {
			for (const to of Object.values(ENCOUNTER_STATUS)) {
				expect(canTransition(from, to, [ROLE.NURSE, ROLE.DOCTOR])).toBe(false);
			}
		}
	});
});

describe('encounterPermissions', () => {
	it('perawat bisa menyelesaikan kunjungan tanpa dokter (D-67)', () => {
		const state = { status: ENCOUNTER_STATUS.IN_NURSING, doctorId: null };
		expect(encounterPermissions(state, NURSE)).toMatchObject({
			canFinish: true,
			canCancel: true,
			canSendToDoctor: true,
			canExamine: false
		});
	});

	it('perawat tidak bisa menyelesaikan atau membatalkan setelah dokter memeriksa', () => {
		const state = { status: ENCOUNTER_STATUS.IN_NURSING, doctorId: DOCTOR.userId };
		expect(encounterPermissions(state, NURSE)).toMatchObject({
			canFinish: false,
			canCancel: false,
			canEditAssessment: true
		});
	});

	it('hanya dokter pemeriksa yang mengisi SOAP; dokter lain harus mengambil alih (AC-IHC-09)', () => {
		const state = { status: ENCOUNTER_STATUS.WITH_DOCTOR, doctorId: DOCTOR.userId };
		expect(encounterPermissions(state, DOCTOR)).toMatchObject({
			canExamine: true,
			canFinish: true,
			canTakeOver: false
		});
		expect(encounterPermissions(state, OTHER_DOCTOR)).toMatchObject({
			canExamine: false,
			canFinish: false,
			canReturnToNursing: false,
			canTakeOver: true
		});
	});

	it('asesmen yang sudah dikirim hanya bisa diubah dokter (D-60)', () => {
		const state = { status: ENCOUNTER_STATUS.WAITING_DOCTOR, doctorId: null };
		expect(encounterPermissions(state, NURSE).canEditAssessment).toBe(false);
		expect(encounterPermissions(state, DOCTOR).canEditAssessment).toBe(true);
	});

	it('tanpa role klinis hanya bisa melihat', () => {
		for (const status of Object.values(ENCOUNTER_STATUS)) {
			const permissions = encounterPermissions({ status, doctorId: null }, VIEWER);
			expect(Object.values(permissions).some(Boolean)).toBe(false);
		}
	});

	it('kunjungan selesai hanya menerima addendum dan surat dari dokternya (AC-IHC-07)', () => {
		const state = { status: ENCOUNTER_STATUS.FINISHED, doctorId: DOCTOR.userId };
		const allowed = Object.entries(encounterPermissions(state, DOCTOR))
			.filter(([, value]) => value)
			.map(([key]) => key);
		expect(allowed).toEqual(['canAddendum', 'canIssueLetter']);
	});
});
