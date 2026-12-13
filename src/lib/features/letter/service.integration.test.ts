import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ENCOUNTER_STATUS, OUTCOME } from '#lib/features/encounter/constants.ts';
import { saveSoap } from '#lib/features/encounter/examination.server.ts';
import { changeFitness, listFitnessChanges } from '#lib/features/encounter/fitness.server.ts';
import { soapSchema } from '#lib/features/encounter/schema.ts';
import { getEncounter, registerAndStartVisit } from '#lib/features/encounter/service.server.ts';
import { finishEncounter, moveEncounter } from '#lib/features/encounter/status.server.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import { updatePatient } from '#lib/features/patient/service.server.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { auditLogs } from '#lib/server/db/schema/index.ts';
import { insertTestActor, insertTestClinic } from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import {
	findLetterId,
	getLetter,
	issueReferral,
	issueSickLeave,
	listLetters,
	voidLetter
} from './service.server.ts';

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

// CMP-001 dan biodata BUDI SANTOSO supaya cocok dengan data dummy ringkasan MCU.
const BUDI = patientSchema.parse({
	companyId: 'CMP-001',
	employeeNumber: 'EMP-0012',
	name: 'BUDI SANTOSO',
	birthDate: '1990-05-12',
	sex: 'MALE',
	department: 'Produksi'
});

const SOAP = soapSchema.parse({
	subjective: 'Batuk pilek 3 hari',
	objective: 'Faring hiperemis',
	assessment: 'ISPA',
	plan: 'Istirahat',
	diagnoses: [{ kind: 'PRIMARY', icd10Code: 'J06.9', name: 'ISPA' }]
});

const SICK_LEAVE = {
	restFrom: '2026-12-11',
	restUntil: '2026-12-13',
	note: '',
	doctorName: 'dr. Contoh'
};
const REFERRAL = {
	referredTo: 'RS Contoh',
	reason: 'Pemeriksaan lanjut',
	history: 'Batuk pilek 3 hari',
	findings: 'Faring hiperemis',
	treatment: '',
	doctorName: 'dr. Contoh'
};
const FINISH = { outcome: OUTCOME.DISCHARGED, closingNote: 'Istirahat', dueOn: '' };

async function setup(tx: Tx, patient = BUDI) {
	const clinic = await insertTestClinic(tx, 'CMP-001');
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
	const doctor = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
	const { id: encounterId } = await registerAndStartVisit(nurse, patient, context);
	const to = ENCOUNTER_STATUS.WITH_DOCTOR;
	await moveEncounter(doctor, encounterId, { to, reason: '' }, context);
	return { nurse, doctor, encounterId, clinicCode: clinic.code };
}

describe('surat (D-66)', () => {
	it('surat sakit tidak memuat diagnosis dan menghitung lama istirahat', async () => {
		await withRollback(async (tx) => {
			const { doctor, encounterId, clinicCode } = await setup(tx);
			await saveSoap(doctor, encounterId, SOAP, context);
			const { id: letterId, number } = await issueSickLeave(
				doctor,
				encounterId,
				SICK_LEAVE,
				context
			);
			expect(number).toMatch(new RegExp(`^SS-${clinicCode}-\\d{8}-0001$`));
			expect(await findLetterId(number)).toBe(letterId);
			const { content } = await getLetter(doctor, encounterId, letterId, context);
			expect(content).toMatchObject({
				type: 'SICK_LEAVE',
				restDays: 3,
				doctorName: 'dr. Contoh'
			});
			expect(JSON.stringify(content)).not.toContain('J06.9');
		});
	});

	it('surat rujukan butuh diagnosis utama dan memuatnya', async () => {
		await withRollback(async (tx) => {
			const { doctor, encounterId } = await setup(tx);
			const issue = () => issueReferral(doctor, encounterId, REFERRAL, context);
			await expect(issue()).rejects.toThrow(ValidationError);
			await saveSoap(doctor, encounterId, SOAP, context);
			const { content } = await getLetter(doctor, encounterId, (await issue()).id, context);
			expect(content).toMatchObject({ diagnoses: [{ kind: 'PRIMARY', icd10Code: 'J06.9' }] });
		});
	});

	it('hanya akun pemeriksa yang membuat surat, juga setelah kunjungan selesai', async () => {
		await withRollback(async (tx) => {
			const { nurse, doctor, encounterId } = await setup(tx);
			const other = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
			await saveSoap(doctor, encounterId, SOAP, context);
			await finishEncounter(doctor, encounterId, FINISH, context);
			const issueAs = (actor: typeof nurse) =>
				issueSickLeave(actor, encounterId, SICK_LEAVE, context);
			await expect(issueAs(nurse)).rejects.toThrow(ConflictError);
			await expect(issueAs(other)).rejects.toThrow(ConflictError);
			const { id: letterId } = await issueAs(doctor);

			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			await expect(getLetter(outsider, encounterId, letterId, context)).rejects.toThrow(
				NotFoundError
			);
		});
	});

	it('surat lama tidak berubah saat biodata diubah, dan pembatalan hanya sekali', async () => {
		await withRollback(async (tx) => {
			const { nurse, doctor, encounterId } = await setup(tx);
			const { id: letterId } = await issueSickLeave(doctor, encounterId, SICK_LEAVE, context);
			const { encounter } = await getEncounter(nurse, encounterId, context);
			await updatePatient(nurse, encounter.patientId, { ...BUDI, name: 'NAMA BARU' }, context);
			const { content } = await getLetter(doctor, encounterId, letterId, context);
			expect(content.patient.name).toBe('BUDI SANTOSO');

			const input = { letterId, reason: 'Salah tanggal' };
			await voidLetter(doctor, encounterId, input, context);
			await expect(voidLetter(doctor, encounterId, input, context)).rejects.toThrow(ConflictError);
			expect(await listLetters(encounterId)).toMatchObject([{ voidReason: 'Salah tanggal' }]);
		});
	});
});

describe('status kelayakan kerja (AC-25, D-65)', () => {
	it('status awal dari ringkasan MCU, lalu dari keputusan IHC terakhir', async () => {
		await withRollback(async (tx) => {
			const { nurse, doctor, encounterId } = await setup(tx);
			const change = (actor: typeof nurse, statusAfter: 'FIT' | 'TEMPORARY_UNFIT') =>
				changeFitness(actor, encounterId, { statusAfter, reason: 'Evaluasi klinis' }, context);
			await expect(change(nurse, 'FIT')).rejects.toThrow(ConflictError);
			await change(doctor, 'TEMPORARY_UNFIT');
			await expect(change(doctor, 'TEMPORARY_UNFIT')).rejects.toThrow(ValidationError);
			await change(doctor, 'FIT');

			const { encounter } = await getEncounter(doctor, encounterId, context);
			const encounterNumber = encounter.number;
			expect(await listFitnessChanges(encounter.patientId)).toMatchObject([
				{ statusBefore: 'TEMPORARY_UNFIT', statusAfter: 'FIT', encounterNumber },
				{
					statusBefore: 'FIT_WITH_RECOMMENDATION',
					statusAfter: 'TEMPORARY_UNFIT',
					encounterNumber
				}
			]);
			const logs = await tx
				.select({ reason: auditLogs.reason })
				.from(auditLogs)
				.where(eq(auditLogs.action, 'FITNESS_STATUS_CHANGED'));
			expect(logs).toHaveLength(2);
		});
	});

	it('ditolak jika status awal tidak diketahui', async () => {
		await withRollback(async (tx) => {
			const guest = { ...BUDI, employeeNumber: '', name: 'TAMU' };
			const { doctor, encounterId } = await setup(tx, guest);
			const input = { statusAfter: 'FIT' as const, reason: 'Evaluasi' };
			await expect(changeFitness(doctor, encounterId, input, context)).rejects.toThrow(
				/Status awal belum diketahui/
			);
		});
	});
});
