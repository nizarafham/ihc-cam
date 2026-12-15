import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildReport, REPORT, REPORT_FORMAT } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { auditLogs } from '#lib/server/db/schema/index.ts';
import { insertTestActor, TEST_LIST } from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError, OutOfScopeError } from '#lib/server/errors.ts';
import { AUDIT_ACTION } from './constants.ts';
import { recordDeniedAccess, recordReportDownload } from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const COMPANY = 'CMP-001';
const OTHER_COMPANY = 'CMP-002';

function entriesOf(tx: Tx, actor: Actor, action: string) {
	return tx
		.select({
			actorRole: auditLogs.actorRole,
			entityType: auditLogs.entityType,
			entityId: auditLogs.entityId,
			companyId: auditLogs.companyId,
			after: auditLogs.after
		})
		.from(auditLogs)
		.where(and(eq(auditLogs.actorUserId, actor.userId), eq(auditLogs.action, action)))
		.orderBy(auditLogs.id);
}

describe('unduhan laporan (BR-022, FR-PIC-013, D-88)', () => {
	const report = buildReport({
		title: 'Karyawan',
		columns: [{ header: 'Nama', value: (row: { name: string }) => row.name }],
		rows: [{ name: 'PASIEN TEST' }],
		total: 1,
		paging: TEST_LIST.paging,
		filters: [{ label: 'NIK atau nama', value: 'TEST' }]
	});
	const filters = [{ label: 'NIK atau nama', value: 'TEST' }];

	it('setiap unduhan tercatat dengan pelaku, perusahaan, dan dokumennya (AC-IHC-11)', async () => {
		await withRollback(async (tx) => {
			const pic = await insertTestActor(tx, ROLE.PIC, COMPANY);
			const download = {
				name: REPORT.PIC_EMPLOYEES,
				format: REPORT_FORMAT.EXCEL,
				ownerId: null,
				report
			};
			await recordReportDownload(pic, context, download);
			await recordReportDownload(pic, context, download);

			const entry = {
				actorRole: ROLE.PIC,
				entityType: 'report',
				entityId: REPORT.PIC_EMPLOYEES,
				companyId: COMPANY,
				after: {
					format: REPORT_FORMAT.EXCEL,
					ownerId: null,
					companyIds: [COMPANY],
					filters,
					page: '1 dari 1',
					rows: 1
				}
			};
			expect(await entriesOf(tx, pic, AUDIT_ACTION.REPORT_DOWNLOADED)).toEqual([entry, entry]);
		});
	});

	it('role untuk semua perusahaan dicatat tanpa perusahaan tertentu', async () => {
		await withRollback(async (tx) => {
			const pharmacist = await insertTestActor(tx, ROLE.CAM_PHARMACIST);
			await recordReportDownload(pharmacist, context, {
				name: REPORT.ITEM_PRICES,
				format: REPORT_FORMAT.PDF,
				ownerId: '7',
				report
			});
			expect(await entriesOf(tx, pharmacist, AUDIT_ACTION.REPORT_DOWNLOADED)).toMatchObject([
				{ companyId: null, after: { ownerId: '7', companyIds: null } }
			]);
		});
	});
});

describe('percobaan membuka data perusahaan lain (D-88)', () => {
	it('tercatat sekali per 30 menit untuk data yang sama', async () => {
		await withRollback(async (tx) => {
			const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, COMPANY);
			const denied = (entityId: number) =>
				new OutOfScopeError(nurse, { entityType: 'patient', entityId, companyId: OTHER_COMPANY });
			await recordDeniedAccess(denied(1));
			await recordDeniedAccess(denied(1));
			await recordDeniedAccess(denied(2));

			const entry = { actorRole: ROLE.CLINIC_STAFF, entityType: 'patient', after: null };
			expect(await entriesOf(tx, nurse, AUDIT_ACTION.ACCESS_DENIED)).toEqual([
				{ ...entry, entityId: '1', companyId: OTHER_COMPANY },
				{ ...entry, entityId: '2', companyId: OTHER_COMPANY }
			]);
		});
	});

	it('data yang memang tidak ada tidak dicatat', async () => {
		await withRollback(async (tx) => {
			const count = () => tx.$count(auditLogs, eq(auditLogs.action, AUDIT_ACTION.ACCESS_DENIED));
			const before = await count();
			await recordDeniedAccess(new NotFoundError());
			expect(await count()).toBe(before);
		});
	});
});
