import { isHttpError } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { STOCK_MANAGER_ROLES } from './constants.ts';

const user = { id: 'user-1', name: 'Uji', email: 'uji@ihc.test', isActive: true };

function catchThrown(run: () => unknown): unknown {
	try {
		run();
	} catch (thrown) {
		return thrown;
	}
	return undefined;
}

describe('akses stok awal dan penyesuaian (D-58)', () => {
	it('menolak Dokter IHC dengan 403 (AC-INV-08)', () => {
		const locals = { user, grants: buildGrants([{ role: ROLE.CLINIC_STAFF, companyId: 'A' }]) };

		const thrown = catchThrown(() => requireRole(locals, STOCK_MANAGER_ROLES));

		expect(isHttpError(thrown, 403)).toBe(true);
	});

	it('mengizinkan Farmasi CAM', () => {
		const locals = { user, grants: buildGrants([{ role: ROLE.CAM_PHARMACIST, companyId: null }]) };

		expect(requireRole(locals, STOCK_MANAGER_ROLES).userId).toBe(user.id);
	});
});
