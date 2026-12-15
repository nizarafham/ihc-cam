import { isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { requireRole, requireScope, requireUser } from './authz.ts';
import { OutOfScopeError } from './errors.ts';

const user = { id: 'user-1', name: 'Uji', email: 'uji@ihc.test', isActive: true };

function catchThrown(run: () => unknown): unknown {
	try {
		run();
	} catch (thrown) {
		return thrown;
	}
	return undefined;
}

describe('requireUser', () => {
	it('mengarahkan tamu ke halaman login', () => {
		const thrown = catchThrown(() => requireUser({ user: undefined, grants: [] }));

		expect(isRedirect(thrown) && thrown.location).toBe('/login');
	});
});

describe('requireRole', () => {
	it('menolak 403 jika user tidak punya role yang dibutuhkan', () => {
		const locals = { user, grants: buildGrants([{ role: ROLE.PIC, companyId: 'A' }]) };

		const thrown = catchThrown(() => requireRole(locals, ROLE.IHC_ADMIN));

		expect(isHttpError(thrown, 403)).toBe(true);
	});

	it('hanya mengembalikan grant untuk role yang dibutuhkan (D-40)', () => {
		const locals = {
			user,
			grants: buildGrants([
				{ role: ROLE.CLINIC_STAFF, companyId: 'A' },
				{ role: ROLE.IHC_ADMIN, companyId: 'B' }
			])
		};

		const actor = requireRole(locals, ROLE.CLINIC_STAFF);

		expect(actor.grants.map((grant) => grant.role)).toEqual([ROLE.CLINIC_STAFF]);
	});
});

describe('requireScope', () => {
	const locals = { user, grants: buildGrants([{ role: ROLE.IHC_ADMIN, companyId: 'A' }]) };

	it('lolos untuk perusahaan dalam scope', () => {
		const actor = requireRole(locals, ROLE.IHC_ADMIN);

		expect(() => requireScope(actor, 'A')).not.toThrow();
	});

	it('menjawab 404 untuk perusahaan di luar scope supaya keberadaan data tidak terungkap (ERR-17)', () => {
		const actor = requireRole(locals, ROLE.IHC_ADMIN);

		const thrown = catchThrown(() => requireScope(actor, 'B'));

		expect(thrown).toBeInstanceOf(OutOfScopeError);
		expect(thrown).toMatchObject({ status: 404, userMessage: 'Data tidak ditemukan.' });
	});
});
