import { describe, expect, it } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { canTransition, ENCOUNTER_STATUS } from './constants.ts';
import { encounterPermissions } from './permissions.ts';

const STAFF = { userId: 'akun-klinik', roles: [ROLE.CLINIC_STAFF] };
const OTHER_STAFF = { userId: 'akun-lain', roles: [ROLE.CLINIC_STAFF] };
const VIEWER = { userId: 'superadmin', roles: [ROLE.SUPERADMIN] };

describe('peta transisi kunjungan', () => {
	it('observasi tidak bisa langsung selesai (BR-016, AC-22)', () => {
		expect(canTransition(ENCOUNTER_STATUS.OBSERVATION, ENCOUNTER_STATUS.FINISHED)).toBe(false);
	});

	it('kunjungan yang sudah selesai atau batal tidak berubah lagi', () => {
		for (const from of [ENCOUNTER_STATUS.FINISHED, ENCOUNTER_STATUS.CANCELLED]) {
			for (const to of Object.values(ENCOUNTER_STATUS)) {
				expect(canTransition(from, to)).toBe(false);
			}
		}
	});
});

describe('encounterPermissions', () => {
	it('kunjungan bisa diselesaikan tanpa dokter, atau langsung diperiksa (D-67, D-69)', () => {
		const state = { status: ENCOUNTER_STATUS.IN_NURSING, doctorId: null };
		expect(encounterPermissions(state, STAFF)).toMatchObject({
			canFinish: true,
			canCancel: true,
			canSendToDoctor: true,
			canStartExam: true,
			canExamine: false
		});
	});

	it('kunjungan yang dikembalikan dari pemeriksaan hanya diselesaikan akun pemeriksanya', () => {
		const state = { status: ENCOUNTER_STATUS.IN_NURSING, doctorId: STAFF.userId };
		expect(encounterPermissions(state, STAFF)).toMatchObject({ canFinish: true, canCancel: false });
		expect(encounterPermissions(state, OTHER_STAFF)).toMatchObject({
			canFinish: false,
			canCancel: false,
			canEditAssessment: true
		});
	});

	it('hanya akun pemeriksa yang mengisi SOAP; akun lain harus mengambil alih (AC-IHC-09)', () => {
		const state = { status: ENCOUNTER_STATUS.WITH_DOCTOR, doctorId: STAFF.userId };
		expect(encounterPermissions(state, STAFF)).toMatchObject({
			canExamine: true,
			canFinish: true,
			canTakeOver: false
		});
		expect(encounterPermissions(state, OTHER_STAFF)).toMatchObject({
			canExamine: false,
			canFinish: false,
			canReturnToNursing: false,
			canTakeOver: true
		});
	});

	it('tanpa role klinis hanya bisa melihat', () => {
		for (const status of Object.values(ENCOUNTER_STATUS)) {
			const permissions = encounterPermissions({ status, doctorId: null }, VIEWER);
			expect(Object.values(permissions).some(Boolean)).toBe(false);
		}
	});

	it('kunjungan selesai hanya menerima addendum dan surat dari pemeriksanya (AC-IHC-07)', () => {
		const state = { status: ENCOUNTER_STATUS.FINISHED, doctorId: STAFF.userId };
		const allowed = Object.entries(encounterPermissions(state, STAFF))
			.filter(([, value]) => value)
			.map(([key]) => key);
		expect(allowed).toEqual(['canAddendum', 'canIssueLetter']);
	});
});
