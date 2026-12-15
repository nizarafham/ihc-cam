import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ENCOUNTER_STATUS, OUTCOME } from '#lib/features/encounter/constants.ts';
import { registerAndStartVisit } from '#lib/features/encounter/service.server.ts';
import { finishEncounter } from '#lib/features/encounter/status.server.ts';
import { LETTER_TYPE } from '#lib/features/letter/constants.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import { REPORT, REPORT_FORMAT } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { auditLogs, encounterLetters, ihcEncounters } from '#lib/server/db/schema/index.ts';
import {
	insertTestActor,
	insertTestClinic,
	TEST_LIST,
	testDocumentNumber
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION } from './constants.ts';
import { getEmployeeMcu, listEmployees } from './employee.server.ts';
import { employeeReport, picVisitReport } from './report.server.ts';
import { listPicVisits } from './visit.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

vi.mock('#lib/integrations/medicalcitra/index.server.ts', async () => {
	const { createClientForMode } = await import('#lib/integrations/medicalcitra/mode.server.ts');
	return {
		ringkasanClient: createClientForMode({ mode: 'mock', apiUrl: undefined, apiKey: undefined })
	};
});

const context = { requestId: 'test' };
const COMPANY = 'CMP-PIC';
const QUERY = { ...TEST_LIST, search: '' };
const FINISH = { outcome: OUTCOME.DISCHARGED, closingNote: 'Boleh kembali bekerja', dueOn: '' };

function patientInput(employeeNumber: string, name: string) {
	return patientSchema.parse({
		companyId: COMPANY,
		employeeNumber,
		name,
		birthDate: '1990-01-15',
		sex: 'MALE',
		department: 'Gudang'
	});
}

function sickLeave(restFrom: string, restUntil: string, restDays: number) {
	return {
		type: LETTER_TYPE.SICK_LEAVE,
		clinicName: 'Klinik',
		companyName: 'PT',
		doctorName: 'dr. Test',
		issuedOn: restFrom,
		patient: {
			name: 'PASIEN PIC',
			employeeNumber: 'PIC-1',
			birthDate: '1990-01-15',
			sex: 'MALE',
			department: 'Gudang'
		},
		restFrom,
		restUntil,
		restDays,
		note: null
	};
}

async function setupVisits(tx: Tx) {
	await insertTestClinic(tx, COMPANY);
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, COMPANY);
	const { id: finishedId } = await registerAndStartVisit(
		nurse,
		patientInput('PIC-1', 'PASIEN PIC'),
		context
	);
	await finishEncounter(nurse, finishedId, FINISH, context);
	// Kunjungan yang masih berjalan tidak boleh terlihat PIC.
	await registerAndStartVisit(nurse, patientInput('PIC-2', 'PASIEN BERJALAN'), context);
	return { nurse, finishedId };
}

async function auditActionsOf(tx: Tx, actor: Actor) {
	const rows = await tx
		.select({ action: auditLogs.action })
		.from(auditLogs)
		.where(eq(auditLogs.actorUserId, actor.userId));
	return rows.map((row) => row.action);
}

describe('kunjungan IHC untuk PIC (D-75)', () => {
	it('hanya tanggal, hasil, dan istirahat dari surat sakit yang berlaku', async () => {
		await withRollback(async (tx) => {
			const { nurse, finishedId } = await setupVisits(tx);
			await tx.insert(encounterLetters).values([
				{
					number: testDocumentNumber(),
					encounterId: finishedId,
					type: LETTER_TYPE.SICK_LEAVE,
					content: sickLeave('2026-12-11', '2026-12-13', 3),
					issuedBy: nurse.userId,
					voidedBy: nurse.userId,
					voidedAt: new Date(),
					voidReason: 'Salah tanggal'
				},
				{
					number: testDocumentNumber(),
					encounterId: finishedId,
					type: LETTER_TYPE.SICK_LEAVE,
					content: sickLeave('2026-12-11', '2026-12-12', 2),
					issuedBy: nurse.userId
				}
			]);
			const pic = await insertTestActor(tx, ROLE.PIC, COMPANY);

			const { visits, total } = await listPicVisits(pic, QUERY, context);
			expect(total).toBe(1);
			const [visit] = visits;
			// Hanya field ini yang boleh sampai ke PIC; keluhan, diagnosis, dan catatan tidak ikut.
			expect(Object.keys(visit ?? {}).toSorted()).toEqual([
				'checkedInAt',
				'department',
				'employeeNumber',
				'endedAt',
				'id',
				'outcome',
				'patientName',
				'rest'
			]);
			expect(visit).toMatchObject({
				id: finishedId,
				patientName: 'PASIEN PIC',
				employeeNumber: 'PIC-1',
				department: 'Gudang',
				outcome: OUTCOME.DISCHARGED,
				rest: { restFrom: '2026-12-11', restUntil: '2026-12-12', restDays: 2 }
			});
			expect(visit?.endedAt).toBeInstanceOf(Date);
			expect(await auditActionsOf(tx, pic)).toEqual([AUDIT_ACTION.VISIT_LIST_VIEWED]);
		});
	});

	it('PIC perusahaan lain tidak melihat kunjungan itu (AC-28)', async () => {
		await withRollback(async (tx) => {
			await setupVisits(tx);
			const outsider = await insertTestActor(tx, ROLE.PIC, 'CMP-LAIN');
			expect((await listPicVisits(outsider, QUERY, context)).total).toBe(0);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 kunjungan', async () => {
		await withRollback(async (tx) => {
			const { nurse, finishedId } = await setupVisits(tx);
			const pic = await insertTestActor(tx, ROLE.PIC, COMPANY);
			const [visit] = await tx
				.select({ patientId: ihcEncounters.patientId, clinicId: ihcEncounters.clinicId })
				.from(ihcEncounters)
				.where(eq(ihcEncounters.id, finishedId));
			if (!visit) throw new Error('Kunjungan tidak ada');
			const list = () => listPicVisits(pic, QUERY, context);
			// Panggilan pertama juga menulis audit; yang dihitung adalah panggilan berikutnya.
			await list();

			const before = await countQueries(list);
			await tx.insert(ihcEncounters).values(
				Array.from({ length: 49 }, () => ({
					...visit,
					number: testDocumentNumber(),
					companyId: COMPANY,
					status: ENCOUNTER_STATUS.FINISHED,
					outcome: OUTCOME.DISCHARGED,
					checkedInBy: nurse.userId,
					endedAt: new Date()
				}))
			);
			const after = await countQueries(list);

			expect(after).toBe(before);
			expect((await list()).visits).toHaveLength(50);
		});
	});
});

describe('karyawan dan ringkasan MCU untuk PIC (D-75)', () => {
	it('daftar hanya membawa identitas dan MCU terakhir di perusahaan PIC', async () => {
		await withRollback(async (tx) => {
			const pic = await insertTestActor(tx, ROLE.PIC, 'CMP-001');
			const result = await listEmployees(
				pic,
				{ companyId: 'CMP-001', search: 'BUDI', paging: TEST_LIST.paging },
				context
			);
			expect(result?.employees).toEqual([
				{
					registrationId: '4936',
					name: 'BUDI SANTOSO',
					employeeNumber: 'EMP-0012',
					department: 'Produksi',
					latestMcu: { mcuDate: '2026-03-12', workStatus: 'FIT_WITH_RECOMMENDATION' }
				}
			]);
			await expect(
				listEmployees(pic, { companyId: 'CMP-002', search: '', paging: TEST_LIST.paging }, context)
			).rejects.toThrow(NotFoundError);
		});
	});

	it('riwayat MCU dari PT sebelumnya tidak tampil, dan aksesnya tercatat (D-10)', async () => {
		await withRollback(async (tx) => {
			const pic = await insertTestActor(tx, ROLE.PIC, 'CMP-001');
			const ahmad = { companyId: 'CMP-001', registrationId: '4938', employeeNumber: 'A1' };

			const result = await getEmployeeMcu(pic, ahmad, context);
			expect(result.employee.name).toBe('AHMAD FAUZI');
			expect(result.summaries.map((row) => row.mcuDate)).toEqual(['2026-04-02']);
			// BMI hanya untuk Dokter/Perawat IHC (D-82).
			expect(JSON.stringify(result)).not.toContain('bmi');
			expect(await auditActionsOf(tx, pic)).toEqual([AUDIT_ACTION.EMPLOYEE_MCU_VIEWED]);

			// NIK yang tidak cocok dengan registration_id dijawab sama dengan data yang tidak ada.
			await expect(
				getEmployeeMcu(pic, { ...ahmad, employeeNumber: 'EMP-0012' }, context)
			).rejects.toThrow(NotFoundError);
		});
	});
});

describe('unduhan laporan oleh PIC (FR-PIC-013)', () => {
	it('setiap unduhan Excel dan PDF tercatat dengan pelaku, perusahaan, dan dokumennya (AC-IHC-11)', async () => {
		await withRollback(async (tx) => {
			await insertTestClinic(tx, 'CMP-001');
			const pic = await insertTestActor(tx, ROLE.PIC, 'CMP-001');
			const query = { companyId: 'CMP-001', search: 'BUDI', paging: TEST_LIST.paging };
			await employeeReport(pic, query, { ...context, format: REPORT_FORMAT.EXCEL });
			await employeeReport(pic, query, { ...context, format: REPORT_FORMAT.EXCEL });
			await picVisitReport(pic, QUERY, { ...context, format: REPORT_FORMAT.PDF });

			const downloads = await tx
				.select({
					actorRole: auditLogs.actorRole,
					entityId: auditLogs.entityId,
					companyId: auditLogs.companyId,
					after: auditLogs.after
				})
				.from(auditLogs)
				.where(
					and(
						eq(auditLogs.actorUserId, pic.userId),
						eq(auditLogs.action, AUDIT_ACTION.REPORT_DOWNLOADED)
					)
				)
				.orderBy(auditLogs.id);
			const employeeDownload = {
				actorRole: ROLE.PIC,
				entityId: 'CMP-001',
				companyId: 'CMP-001',
				after: {
					report: REPORT.PIC_EMPLOYEES,
					format: REPORT_FORMAT.EXCEL,
					filters: [
						{ label: 'Perusahaan', value: 'PT CMP-001' },
						{ label: 'NIK atau nama', value: 'BUDI' }
					],
					page: '1 dari 1',
					rows: 1
				}
			};
			expect(downloads).toHaveLength(3);
			expect(downloads.slice(0, 2)).toEqual([employeeDownload, employeeDownload]);
			expect(downloads[2]).toMatchObject({
				actorRole: ROLE.PIC,
				entityId: 'CMP-001',
				companyId: 'CMP-001',
				after: { report: REPORT.PIC_VISITS, format: REPORT_FORMAT.PDF }
			});
		});
	});
});
