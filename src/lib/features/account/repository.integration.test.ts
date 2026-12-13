import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { listWindow } from '#lib/list-query.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import { clinics, userRoles } from '#lib/server/db/schema/index.ts';
import { TEST_LIST, testClinicCode } from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { ROLE, type Role } from './constants.ts';
import * as repository from './repository.server.ts';

const A = 'TEST-A';
const B = 'TEST-B';

async function createUser(tx: Tx, name: string, access: { role: Role; companyId?: string }[]) {
	const id = crypto.randomUUID();
	await repository.insertUser(tx, { id, name, email: `${id}@ihc.test`, now: new Date() });
	await Promise.all(
		access.map(async (item) => {
			const userRoleId = await repository.insertUserRole(tx, {
				userId: id,
				role: item.role,
				createdBy: id
			});
			if (item.companyId) await repository.insertScope(tx, userRoleId, item.companyId);
		})
	);
	return id;
}

describe('selectGrantRows', () => {
	it('hanya memuat role aktif beserta scope-nya', async () => {
		await withRollback(async (tx) => {
			const userId = await createUser(tx, 'Ganda', [
				{ role: ROLE.CLINIC_STAFF, companyId: A },
				{ role: ROLE.IHC_ADMIN, companyId: B }
			]);
			const adminRole = await repository.findUserRole(tx, userId, ROLE.IHC_ADMIN);
			if (adminRole) await repository.setUserRoleActive(tx, adminRole.id, false, userId);

			const rows = await repository.selectGrantRows(tx, userId);

			expect(rows).toEqual([{ role: ROLE.CLINIC_STAFF, companyId: A }]);
		});
	});
});

describe('kolom pelaku (D-77)', () => {
	it('mencatat pembuat dan pengubah terakhir klinik dan role', async () => {
		await withRollback(async (tx) => {
			const [creatorId, editorId] = await Promise.all([
				createUser(tx, 'Admin Satu', []),
				createUser(tx, 'Admin Dua', [])
			]);
			const clinicId = await repository.insertClinic(
				tx,
				{ companyId: A, companyName: 'PT UJI', name: 'Klinik Uji', code: testClinicCode() },
				creatorId
			);
			await repository.setClinicActive(tx, clinicId, false, editorId);
			const userRoleId = await repository.insertUserRole(tx, {
				userId: editorId,
				role: ROLE.IHC_ADMIN,
				createdBy: creatorId
			});
			await repository.setUserRoleActive(tx, userRoleId, false, editorId);

			const [[clinic], [userRole]] = await Promise.all([
				tx
					.select({ createdBy: clinics.createdBy, updatedBy: clinics.updatedBy })
					.from(clinics)
					.where(eq(clinics.id, clinicId)),
				tx
					.select({ createdBy: userRoles.createdBy, updatedBy: userRoles.updatedBy })
					.from(userRoles)
					.where(eq(userRoles.id, userRoleId))
			]);
			expect(clinic).toEqual({ createdBy: creatorId, updatedBy: editorId });
			expect(userRole).toEqual({ createdBy: creatorId, updatedBy: editorId });
		});
	});
});

const WINDOW = listWindow(TEST_LIST.paging);

describe('listUsers', () => {
	it('membatasi ke user yang punya scope di perusahaan filter', async () => {
		await withRollback(async (tx) => {
			const inA = await createUser(tx, 'Perawat A', [{ role: ROLE.CLINIC_STAFF, companyId: A }]);
			await createUser(tx, 'Perawat B', [{ role: ROLE.CLINIC_STAFF, companyId: B }]);

			const rows = await repository.listUsers(tx, {
				companyIds: [A],
				search: '',
				...WINDOW
			});

			expect(rows.map((row) => row.id)).toEqual([inA]);
		});
	});

	it('pencarian memperlakukan % sebagai teks biasa', async () => {
		await withRollback(async (tx) => {
			await createUser(tx, 'Perawat A', [{ role: ROLE.CLINIC_STAFF, companyId: A }]);

			const total = await repository.countUsers(tx, { companyIds: [A], search: '%' });

			expect(total).toBe(0);
		});
	});

	it('jumlah query sama untuk 1 dan 50 user', async () => {
		await withRollback(async (tx) => {
			const first = await createUser(tx, 'User 00', [{ role: ROLE.CLINIC_STAFF, companyId: A }]);
			const others = await Promise.all(
				Array.from({ length: 49 }, (_, index) =>
					createUser(tx, `User ${String(index + 1).padStart(2, '0')}`, [
						{ role: ROLE.CLINIC_STAFF, companyId: A },
						{ role: ROLE.PIC, companyId: A }
					])
				)
			);
			const filter = { companyIds: [A], search: '' };

			const forOne = await countQueries(async () => {
				await repository.listUsers(tx, { ...filter, search: 'User 00', ...WINDOW });
				await repository.listAccessForUsers(tx, [first]);
			});
			const forFifty = await countQueries(async () => {
				await repository.listUsers(tx, { ...filter, ...WINDOW });
				await repository.listAccessForUsers(tx, [first, ...others]);
			});

			expect(forFifty).toBe(forOne);
		});
	});
});

describe('constraint', () => {
	it('scope yang sama untuk user+role yang sama ditolak sebagai duplikat', async () => {
		await withRollback(async (tx) => {
			const userId = await createUser(tx, 'Dokter', [{ role: ROLE.CLINIC_STAFF, companyId: A }]);
			const role = await repository.findUserRole(tx, userId, ROLE.CLINIC_STAFF);

			const duplicate = repository.insertScope(tx, role?.id ?? 0, A).then(
				() => null,
				(cause: unknown) => cause
			);

			expect(isDuplicateKeyError(await duplicate)).toBe(true);
		});
	});

	it('satu perusahaan hanya punya satu klinik (D-44)', async () => {
		await withRollback(async (tx) => {
			const clinic = { companyId: A, companyName: 'PT UJI', name: 'Klinik Uji' };
			await repository.insertClinic(tx, { ...clinic, code: testClinicCode() }, null);

			const duplicate = repository
				.insertClinic(tx, { ...clinic, code: testClinicCode() }, null)
				.then(
					() => null,
					(cause: unknown) => cause
				);

			expect(isDuplicateKeyError(await duplicate)).toBe(true);
		});
	});
});
