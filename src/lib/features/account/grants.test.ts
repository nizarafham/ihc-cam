import { describe, expect, it } from 'vitest';
import { ROLE } from './constants.ts';
import {
	buildGrants,
	canManageAllAccess,
	companyFilterOf,
	grantAllowingGrant,
	grantCoversCompany,
	grantsForRoles
} from './grants.ts';

const A = 'CMP-A';
const B = 'CMP-B';

describe('buildGrants', () => {
	it('mengelompokkan scope per role', () => {
		const grants = buildGrants([
			{ role: ROLE.CLINIC_STAFF, companyId: A },
			{ role: ROLE.CLINIC_STAFF, companyId: B },
			{ role: ROLE.SUPERADMIN, companyId: null }
		]);

		expect(grants).toEqual([
			{ role: ROLE.CLINIC_STAFF, kind: 'COMPANY', companyIds: [A, B] },
			{ role: ROLE.SUPERADMIN, kind: 'GLOBAL' }
		]);
	});

	it('role berscope perusahaan tanpa scope tidak mencakup perusahaan mana pun (default-deny)', () => {
		const [grant] = buildGrants([{ role: ROLE.CLINIC_STAFF, companyId: null }]);

		expect(grant && grantCoversCompany(grant, A)).toBe(false);
	});

	it('mengabaikan role yang tidak dikenal', () => {
		expect(buildGrants([{ role: 'ROLE_LAMA', companyId: A }])).toEqual([]);
	});
});

describe('scope melekat ke pasangan user+role (D-40)', () => {
	// Dokter di klinik A dan Admin IHC di klinik B.
	const grants = buildGrants([
		{ role: ROLE.CLINIC_STAFF, companyId: A },
		{ role: ROLE.IHC_ADMIN, companyId: B }
	]);

	it('aksi dokter hanya mencakup klinik A', () => {
		const filter = companyFilterOf(grantsForRoles(grants, [ROLE.CLINIC_STAFF]));

		expect(filter).toEqual({ all: false, companyIds: [A] });
	});

	it('scope Admin IHC di B tidak memberi hak dokter di B', () => {
		const doctorGrants = grantsForRoles(grants, [ROLE.CLINIC_STAFF]);

		expect(doctorGrants.some((grant) => grantCoversCompany(grant, B))).toBe(false);
	});
});

describe('companyFilterOf', () => {
	it('role global berarti semua perusahaan', () => {
		const grants = buildGrants([
			{ role: ROLE.SUPERADMIN, companyId: null },
			{ role: ROLE.IHC_ADMIN, companyId: A }
		]);

		expect(companyFilterOf(grants)).toEqual({ all: true });
	});
});

describe('grantAllowingGrant (D-46)', () => {
	const adminA = buildGrants([{ role: ROLE.IHC_ADMIN, companyId: A }]);
	const superadmin = buildGrants([{ role: ROLE.SUPERADMIN, companyId: null }]);

	it('Admin IHC memberi Dokter/Perawat dan PIC di perusahaannya', () => {
		for (const role of [ROLE.CLINIC_STAFF, ROLE.PIC]) {
			expect(grantAllowingGrant(adminA, role, A)?.role).toBe(ROLE.IHC_ADMIN);
		}
	});

	it('Admin IHC tidak bisa memberi akses di perusahaan lain', () => {
		expect(grantAllowingGrant(adminA, ROLE.CLINIC_STAFF, B)).toBeUndefined();
	});

	it('Admin IHC tidak bisa memberi role Admin IHC, Farmasi CAM, atau Superadmin', () => {
		expect(grantAllowingGrant(adminA, ROLE.IHC_ADMIN, A)).toBeUndefined();
		expect(grantAllowingGrant(adminA, ROLE.CAM_PHARMACIST, null)).toBeUndefined();
		expect(grantAllowingGrant(adminA, ROLE.SUPERADMIN, null)).toBeUndefined();
	});

	it('Superadmin memberi semua role', () => {
		expect(grantAllowingGrant(superadmin, ROLE.IHC_ADMIN, B)?.role).toBe(ROLE.SUPERADMIN);
		expect(grantAllowingGrant(superadmin, ROLE.CAM_PHARMACIST, null)?.role).toBe(ROLE.SUPERADMIN);
	});

	it('role berscope perusahaan butuh perusahaan', () => {
		expect(grantAllowingGrant(superadmin, ROLE.CLINIC_STAFF, null)).toBeUndefined();
	});

	it('dokter tidak bisa memberi role apa pun', () => {
		const doctor = buildGrants([{ role: ROLE.CLINIC_STAFF, companyId: A }]);

		expect(grantAllowingGrant(doctor, ROLE.CLINIC_STAFF, A)).toBeUndefined();
	});
});

describe('canManageAllAccess', () => {
	const adminA = buildGrants([{ role: ROLE.IHC_ADMIN, companyId: A }]);

	it('Admin IHC mengelola user yang semua aksesnya di perusahaannya', () => {
		const access = [
			{ role: ROLE.CLINIC_STAFF, companyId: A },
			{ role: ROLE.PIC, companyId: A }
		];

		expect(canManageAllAccess(adminA, access)).toBe(true);
	});

	it('Admin IHC tidak mengelola user yang juga bertugas di perusahaan lain', () => {
		const access = [
			{ role: ROLE.CLINIC_STAFF, companyId: A },
			{ role: ROLE.CLINIC_STAFF, companyId: B }
		];

		expect(canManageAllAccess(adminA, access)).toBe(false);
	});

	it('Admin IHC tidak mengelola Admin IHC lain', () => {
		expect(canManageAllAccess(adminA, [{ role: ROLE.IHC_ADMIN, companyId: A }])).toBe(false);
	});
});
