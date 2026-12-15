import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { addDays, todayInJakarta } from '#lib/dates.ts';
import { ROLE } from '#lib/features/account/constants.ts';
import { updateAllergy } from '#lib/features/patient/allergy.server.ts';
import {
	ALLERGY_STATUS,
	AUDIT_ACTION as PATIENT_AUDIT_ACTION,
	PATIENT_SEARCH_LIMIT,
	SEX
} from '#lib/features/patient/constants.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import {
	DuplicatePatientError,
	getPatient,
	listPatientTransfers,
	updatePatient
} from '#lib/features/patient/service.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	auditLogs,
	followUpRecords,
	ihcEncounters,
	nursingAssessments,
	patients
} from '#lib/server/db/schema/index.ts';
import {
	insertTestActor,
	insertTestClinic,
	TEST_LIST,
	testDocumentNumber
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { saveAssessment } from './assessment.server.ts';
import {
	AUDIT_ACTION,
	ENCOUNTER_STATUS,
	FOLLOW_UP_STATUS,
	OUTCOME,
	TRIAGE,
	TRIAGE_FILTER_NONE
} from './constants.ts';
import { saveSoap } from './examination.server.ts';
import { cancelFollowUp, listOpenFollowUps } from './follow-up.server.ts';
import { addAddendum, addProgressNote } from './note.server.ts';
import { assessmentSchema, soapSchema } from './schema.ts';
import {
	findEncounterId,
	getEncounter,
	listPatientVisits,
	listQueue,
	listVisitHistory,
	registerAndStartVisit,
	searchPatientsForVisit,
	startVisit,
	transferAndStartVisit,
	type QueueQuery,
	type VisitHistoryQuery
} from './service.server.ts';
import { finishEncounter, moveEncounter } from './status.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const QUEUE_QUERY: QueueQuery = { ...TEST_LIST, status: null, triage: null, companyId: null };
const HISTORY_QUERY: VisitHistoryQuery = {
	...TEST_LIST,
	search: '',
	status: null,
	outcome: null,
	companyId: null
};

function patientInput(companyId: string, overrides: Record<string, unknown> = {}) {
	return patientSchema.parse({
		companyId,
		employeeNumber: 'EMP-T1',
		name: 'PASIEN TEST',
		birthDate: '1990-01-15',
		sex: SEX.MALE,
		department: 'Produksi',
		...overrides
	});
}

const ASSESSMENT = assessmentSchema.parse({
	triage: 'GREEN',
	chiefComplaint: 'Pusing',
	systolic: 120,
	diastolic: 80,
	temperature: 36.7
});

const SOAP = soapSchema.parse({
	subjective: 'Pusing sejak pagi',
	objective: 'Keadaan umum baik',
	assessment: 'Tension type headache',
	plan: 'Istirahat dan obat',
	diagnoses: [{ kind: 'PRIMARY', icd10Code: 'G44.2', name: 'Tension-type headache' }]
});

const FINISH = { outcome: OUTCOME.DISCHARGED, closingNote: 'Boleh kembali bekerja', dueOn: '' };

async function setup(tx: Tx, companyId = 'CMP-ENC', patient: Record<string, unknown> = {}) {
	await insertTestClinic(tx, companyId);
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, companyId);
	const doctor = await insertTestActor(tx, ROLE.CLINIC_STAFF, companyId);
	const { id: encounterId, number } = await registerAndStartVisit(
		nurse,
		patientInput(companyId, patient),
		context
	);
	return { companyId, nurse, doctor, encounterId, number };
}

function move(actor: Actor, encounterId: number, to: Parameters<typeof moveEncounter>[2]['to']) {
	return moveEncounter(actor, encounterId, { to, reason: 'catatan test' }, context);
}

// Perawat mengirim, dokter memeriksa dan mengisi SOAP.
async function examine(s: Awaited<ReturnType<typeof setup>>) {
	await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
	await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WAITING_DOCTOR);
	await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
	await saveSoap(s.doctor, s.encounterId, SOAP, context);
}

async function detail(actor: Actor, encounterId: number) {
	return getEncounter(actor, encounterId, context);
}

describe('nomor kunjungan (D-79)', () => {
	it('memakai ID perusahaan dan tanggal Jakarta, berurutan per IHC per hari (D-79, D-80)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const today = todayInJakarta().replaceAll('-', '');
			expect(s.number).toBe(`KJ-CMP-ENC-${today}-0001`);

			const second = await registerAndStartVisit(
				s.nurse,
				patientInput(s.companyId, { employeeNumber: 'EMP-NOMOR', name: 'PASIEN NOMOR' }),
				context
			);
			expect(second.number).toBe(`KJ-CMP-ENC-${today}-0002`);
			expect(await findEncounterId(second.number)).toBe(second.id);
			await expect(findEncounterId('KJ-TIDAK-ADA')).rejects.toThrow(NotFoundError);
		});
	});
});

describe('kunjungan tanpa dokter (D-67)', () => {
	it('perawat mendaftarkan, mengisi asesmen, lalu menyelesaikan dengan waktu mulai dan selesai', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);

			const { encounter, assessment, events, permissions } = await detail(s.nurse, s.encounterId);
			expect(encounter).toMatchObject({
				status: ENCOUNTER_STATUS.FINISHED,
				outcome: OUTCOME.DISCHARGED,
				department: 'Produksi',
				doctorId: null
			});
			expect(encounter.endedAt?.getTime()).toBeGreaterThanOrEqual(encounter.checkedInAt.getTime());
			expect(assessment).toMatchObject({ systolic: 120, temperature: '36.7' });
			expect(events.map((event) => event.toStatus)).toEqual([
				ENCOUNTER_STATUS.IN_NURSING,
				ENCOUNTER_STATUS.FINISHED
			]);
			expect(permissions).toMatchObject({ canEditAssessment: false, canAddendum: true });
		});
	});

	it('kunjungan kedua untuk pasien yang sama ditolak selama yang pertama berjalan', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			const start = () => startVisit(s.nurse, { patientId: encounter.patientId }, context);
			await expect(start()).rejects.toThrow(`masih punya kunjungan yang berjalan (${s.number})`);

			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			expect((await start()).id).toBeGreaterThan(s.encounterId);
		});
	});

	it('mengirim ke dokter tanpa asesmen ditolak', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await expect(move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WAITING_DOCTOR)).rejects.toThrow(
				/Isi asesmen dulu/
			);
		});
	});

	it('membatalkan wajib dengan catatan', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const cancel = (reason: string) =>
				moveEncounter(s.nurse, s.encounterId, { to: ENCOUNTER_STATUS.CANCELLED, reason }, context);
			await expect(cancel('')).rejects.toThrow(ValidationError);
			await cancel('Pasien pergi');
			const { encounter } = await detail(s.nurse, s.encounterId);
			expect(encounter).toMatchObject({ status: 'CANCELLED', closingNote: 'Pasien pergi' });
			expect(encounter.endedAt).not.toBeNull();
		});
	});
});

describe('kunjungan dengan dokter', () => {
	it('dokter menyelesaikan setelah SOAP dan diagnosis utama terisi (D-63)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WAITING_DOCTOR);
			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			const finish = () => finishEncounter(s.doctor, s.encounterId, FINISH, context);

			await expect(finish()).rejects.toThrow(/SOAP/);
			await saveSoap(s.doctor, s.encounterId, { ...SOAP, diagnoses: [] }, context);
			await expect(finish()).rejects.toThrow(/ICD-10/);
			await saveSoap(s.doctor, s.encounterId, SOAP, context);
			await finish();

			const result = await detail(s.doctor, s.encounterId);
			expect(result.encounter.status).toBe(ENCOUNTER_STATUS.FINISHED);
			expect(result.diagnoses).toHaveLength(1);
			expect(result.durations.firstConsultationMs).not.toBeNull();
		});
	});

	it('akun lain ditolak menyelesaikan kunjungan yang sudah diperiksa (D-67, D-69)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await examine(s);
			await expect(finishEncounter(s.nurse, s.encounterId, FINISH, context)).rejects.toThrow(
				ConflictError
			);
			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.IN_NURSING);
			await expect(finishEncounter(s.nurse, s.encounterId, FINISH, context)).rejects.toThrow(
				ConflictError
			);
			await expect(move(s.nurse, s.encounterId, ENCOUNTER_STATUS.CANCELLED)).rejects.toThrow(
				ConflictError
			);
		});
	});

	it('salah tekan "Mulai periksa" bisa dikembalikan lalu diselesaikan tanpa SOAP (D-69)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.IN_NURSING);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			const { encounter } = await detail(s.nurse, s.encounterId);
			expect(encounter.status).toBe(ENCOUNTER_STATUS.FINISHED);
		});
	});

	it('observasi membuat kunjungan tetap berjalan sampai dokter memutuskan (AC-22)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await examine(s);
			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.OBSERVATION);
			await expect(finishEncounter(s.doctor, s.encounterId, FINISH, context)).rejects.toThrow(
				ConflictError
			);
			await addProgressNote(s.nurse, s.encounterId, { text: 'Keluhan berkurang' }, context);
			const observing = await detail(s.doctor, s.encounterId);
			expect(observing.encounter.endedAt).toBeNull();
			expect(observing.durations.observationMs).not.toBeNull();
			expect(observing.notes).toMatchObject([{ kind: 'PROGRESS', text: 'Keluhan berkurang' }]);

			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			await finishEncounter(s.doctor, s.encounterId, FINISH, context);
		});
	});

	it('asesmen yang sudah dikirim bisa diubah, nilai lama dan baru tercatat (D-60)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WAITING_DOCTOR);
			const changed = { ...ASSESSMENT, systolic: 140 };
			await saveAssessment(s.doctor, s.encounterId, changed, context);

			const [log] = await tx
				.select({ before: auditLogs.before, after: auditLogs.after })
				.from(auditLogs)
				.where(
					and(
						eq(auditLogs.action, AUDIT_ACTION.ASSESSMENT_SAVED),
						eq(auditLogs.actorUserId, s.doctor.userId)
					)
				);
			expect(log).toMatchObject({ before: { systolic: 120 }, after: { systolic: 140 } });
		});
	});

	it('mencatat pengisi pertama asesmen dan pengubah terakhir kunjungan (D-77)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			await move(s.nurse, s.encounterId, ENCOUNTER_STATUS.WAITING_DOCTOR);
			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			await saveAssessment(s.doctor, s.encounterId, { ...ASSESSMENT, pulse: 90 }, context);

			const [[assessment], [encounter]] = await Promise.all([
				tx
					.select({
						createdBy: nursingAssessments.createdBy,
						updatedBy: nursingAssessments.updatedBy
					})
					.from(nursingAssessments)
					.where(eq(nursingAssessments.encounterId, s.encounterId)),
				tx
					.select({ updatedBy: ihcEncounters.updatedBy, updatedAt: ihcEncounters.updatedAt })
					.from(ihcEncounters)
					.where(eq(ihcEncounters.id, s.encounterId))
			]);
			expect(assessment).toEqual({ createdBy: s.nurse.userId, updatedBy: s.doctor.userId });
			expect(encounter?.updatedBy).toBe(s.doctor.userId);
			expect(encounter?.updatedAt).toBeInstanceOf(Date);
		});
	});

	it('dokter lain mengambil alih dalam kunjungan yang sama (AC-IHC-09)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await examine(s);
			const other = await insertTestActor(tx, ROLE.CLINIC_STAFF, s.companyId);
			await expect(saveSoap(other, s.encounterId, SOAP, context)).rejects.toThrow(ConflictError);
			await move(other, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			await saveSoap(other, s.encounterId, SOAP, context);
			await expect(saveSoap(s.doctor, s.encounterId, SOAP, context)).rejects.toThrow(ConflictError);
			await finishEncounter(other, s.encounterId, FINISH, context);
			const { encounter } = await detail(other, s.encounterId);
			expect(encounter.doctorId).toBe(other.userId);
		});
	});

	it('dokter menangani darurat tanpa asesmen (D-64)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await move(s.doctor, s.encounterId, ENCOUNTER_STATUS.WITH_DOCTOR);
			await saveSoap(s.doctor, s.encounterId, SOAP, context);
			await finishEncounter(s.doctor, s.encounterId, FINISH, context);
			const { encounter, assessment } = await detail(s.doctor, s.encounterId);
			expect(encounter.status).toBe(ENCOUNTER_STATUS.FINISHED);
			expect(assessment).toBeUndefined();
		});
	});

	it('nama diagnosis dari daftar ICD-10 tidak bisa diganti', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await examine(s);
			const diagnoses = [{ ...SOAP.diagnoses[0], kind: 'PRIMARY', icd10Code: 'A09', name: 'X' }];
			await saveSoap(s.doctor, s.encounterId, soapSchema.parse({ ...SOAP, diagnoses }), context);
			const result = await detail(s.doctor, s.encounterId);
			expect(result.diagnoses).toMatchObject([
				{ icd10Code: 'A09', name: 'Diare dan gastroenteritis' }
			]);
		});
	});
});

describe('catatan terkunci (AC-IHC-07)', () => {
	it('kunjungan selesai hanya menerima addendum dengan alasan', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await examine(s);
			await finishEncounter(s.doctor, s.encounterId, FINISH, context);
			const id = s.encounterId;
			await expect(saveSoap(s.doctor, id, SOAP, context)).rejects.toThrow(ConflictError);
			await expect(saveAssessment(s.doctor, id, ASSESSMENT, context)).rejects.toThrow(
				ConflictError
			);
			await expect(addProgressNote(s.nurse, id, { text: 'x' }, context)).rejects.toThrow(
				ConflictError
			);

			await addAddendum(s.doctor, id, { text: 'Koreksi', reason: 'Salah ketik' }, context);
			const { notes } = await detail(s.doctor, id);
			expect(notes).toMatchObject([{ kind: 'ADDENDUM', reason: 'Salah ketik' }]);
		});
	});
});

describe('kontrol ulang (D-62)', () => {
	async function finishWithControl(s: Awaited<ReturnType<typeof setup>>, days = 7) {
		const dueOn = addDays(todayInJakarta(), days);
		await finishEncounter(
			s.nurse,
			s.encounterId,
			{ ...FINISH, outcome: OUTCOME.CONTROL, dueOn },
			context
		);
		const { followUps } = await listOpenFollowUps(s.nurse, TEST_LIST);
		const [followUp] = followUps;
		if (!followUp) throw new Error('Jadwal kontrol tidak terbentuk');
		return followUp;
	}

	it('kunjungan kontrol terhubung ke kunjungan asal dan menutup jadwalnya', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const followUp = await finishWithControl(s);
			const [found] = await searchPatientsForVisit(s.nurse, 'EMP-T1');
			expect(found?.followUp?.id).toBe(followUp.id);

			const input = { patientId: followUp.patientId, followUpId: followUp.id };
			const { id: visitId } = await startVisit(s.nurse, input, context);
			const [visit, source] = await Promise.all([
				detail(s.nurse, visitId),
				detail(s.nurse, s.encounterId)
			]);
			expect(visit.controlOf?.encounterNumber).toBe(source.encounter.number);
			expect((await listOpenFollowUps(s.nurse, TEST_LIST)).total).toBe(0);

			await finishEncounter(s.nurse, visitId, FINISH, context);
			await expect(startVisit(s.nurse, input, context)).rejects.toThrow(/sudah ditutup/);
		});
	});

	it('jadwal milik pasien lain ditolak', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const followUp = await finishWithControl(s);
			const otherInput = patientInput(s.companyId, { employeeNumber: 'EMP-T2', name: 'LAIN' });
			const { id: otherId } = await registerAndStartVisit(s.nurse, otherInput, context);
			await finishEncounter(s.nurse, otherId, FINISH, context);
			const { encounter } = await detail(s.nurse, otherId);
			await expect(
				startVisit(s.nurse, { patientId: encounter.patientId, followUpId: followUp.id }, context)
			).rejects.toThrow(NotFoundError);
		});
	});

	it('jadwal bisa dibatalkan dengan alasan, tetapi tidak oleh klinik lain', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const followUp = await finishWithControl(s);
			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			await expect(cancelFollowUp(outsider, followUp.id, 'x', context)).rejects.toThrow(
				NotFoundError
			);
			await cancelFollowUp(s.nurse, followUp.id, 'Pasien pindah', context);
			const [row] = await tx
				.select({ status: followUpRecords.status, reason: followUpRecords.closeReason })
				.from(followUpRecords)
				.where(eq(followUpRecords.id, followUp.id));
			expect(row).toEqual({ status: 'CANCELLED', reason: 'Pasien pindah' });
		});
	});

	it('tanggal kontrol yang sudah lewat ditolak', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await expect(finishWithControl(s, 0)).rejects.toThrow(/setelah hari ini/);
		});
	});
});

describe('data pasien (D-59)', () => {
	it('NIK yang sudah terdaftar ditolak dan pasien lamanya dikembalikan', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const error: unknown = await registerAndStartVisit(
				s.nurse,
				patientInput(s.companyId, { name: 'NAMA LAIN', birthDate: '1980-02-02' }),
				context
			).catch((cause: unknown) => cause);
			expect(error).toBeInstanceOf(DuplicatePatientError);
			expect(error).toMatchObject({ canConfirm: false, patients: [{ name: 'PASIEN TEST' }] });
		});
	});

	it('nama dan tanggal lahir yang sama harus dikonfirmasi', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const twin = { employeeNumber: '', name: 'pasien  test' };
			await expect(
				registerAndStartVisit(s.nurse, patientInput(s.companyId, twin), context)
			).rejects.toMatchObject({ canConfirm: true });
			const confirmed = patientInput(s.companyId, { ...twin, confirmDuplicate: true });
			expect((await registerAndStartVisit(s.nurse, confirmed, context)).id).toBeGreaterThan(0);
		});
	});

	it('NIK yang sama di perusahaan lain boleh, dan NIK kosong boleh lebih dari satu', async () => {
		await withRollback(async (tx) => {
			await setup(tx);
			const other = await setup(tx, 'CMP-ENC2', { name: 'PASIEN LAIN' });
			const guest = (name: string) => patientInput('CMP-ENC2', { employeeNumber: '', name });
			await registerAndStartVisit(other.nurse, guest('TAMU SATU'), context);
			await registerAndStartVisit(other.nurse, guest('TAMU DUA'), context);
			expect((await listQueue(other.nurse, QUEUE_QUERY)).total).toBe(3);
		});
	});

	it('biodata diubah dengan nilai lama dan baru di audit, tanpa mengubah kunjungan lama', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			await updatePatient(
				s.doctor,
				encounter.patientId,
				patientInput(s.companyId, { department: 'Gudang' }),
				context
			);
			const [patient] = await tx
				.select({ createdBy: patients.createdBy, updatedBy: patients.updatedBy })
				.from(patients)
				.where(eq(patients.id, encounter.patientId));
			expect(patient).toEqual({ createdBy: s.nurse.userId, updatedBy: s.doctor.userId });
			const [log] = await tx
				.select({ before: auditLogs.before, after: auditLogs.after })
				.from(auditLogs)
				.where(eq(auditLogs.action, 'PATIENT_UPDATED'));
			expect(log).toMatchObject({
				before: { department: 'Produksi' },
				after: { department: 'Gudang' }
			});
			expect((await detail(s.nurse, s.encounterId)).encounter.department).toBe('Produksi');
		});
	});
});

describe('data pekerjaan dan kontak pasien (D-87)', () => {
	const WORK = { jobTitle: 'Operator', workLocation: 'Gedung B' };
	const CONTACT = { phone: '0812 0000 0001', address: 'Jl. Contoh 1' };

	it('kunjungan menyimpan jabatan dan ruangan saat itu, perubahannya tercatat di audit', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'CMP-ENC', { ...WORK, ...CONTACT });
			const { encounter } = await detail(s.nurse, s.encounterId);
			expect(encounter).toMatchObject(WORK);

			const changes = { ...WORK, ...CONTACT, jobTitle: 'Supervisor' };
			await updatePatient(
				s.nurse,
				encounter.patientId,
				patientInput(s.companyId, changes),
				context
			);
			expect(await getPatient(s.nurse, encounter.patientId, context)).toMatchObject(changes);
			expect((await detail(s.nurse, s.encounterId)).encounter.jobTitle).toBe('Operator');
			const [log] = await tx
				.select({ before: auditLogs.before, after: auditLogs.after })
				.from(auditLogs)
				.where(
					and(
						eq(auditLogs.action, PATIENT_AUDIT_ACTION.PATIENT_UPDATED),
						eq(auditLogs.entityId, String(encounter.patientId))
					)
				);
			expect(log).toMatchObject({ before: { ...WORK, ...CONTACT }, after: changes });
		});
	});

	it('pencarian pasien tidak memuat kontak dan alergi', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'CMP-ENC', { ...WORK, ...CONTACT });
			const [found] = await searchPatientsForVisit(s.nurse, 'EMP-T1');
			expect(found).toMatchObject({ name: 'PASIEN TEST' });
			expect(JSON.stringify(found)).not.toMatch(/0812|Jl. Contoh|allerg/);
		});
	});
});

describe('alergi pasien (D-84)', () => {
	const PENICILLIN = { allergyStatus: ALLERGY_STATUS.KNOWN, allergies: 'Penisilin' };
	const NO_ALLERGY = { allergyStatus: ALLERGY_STATUS.NONE, allergies: '' };

	const allergyLogs = (tx: Tx, patientId: number) =>
		tx
			.select({ before: auditLogs.before, after: auditLogs.after })
			.from(auditLogs)
			.where(
				and(
					eq(auditLogs.action, PATIENT_AUDIT_ACTION.PATIENT_ALLERGY_UPDATED),
					eq(auditLogs.entityId, String(patientId))
				)
			)
			.orderBy(auditLogs.id);

	it('yang dicatat di asesmen terlihat di kunjungan berikutnya', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const first = await detail(s.nurse, s.encounterId);
			const { patientId } = first.encounter;
			expect(first.allergy).toEqual({ allergyStatus: ALLERGY_STATUS.UNKNOWN, allergies: null });

			const assessment = { ...ASSESSMENT, ...PENICILLIN };
			await saveAssessment(s.nurse, s.encounterId, assessment, context);
			// Menyimpan ulang tanpa mengubah alergi tidak menambah catatan audit.
			await saveAssessment(s.nurse, s.encounterId, { ...assessment, pulse: 88 }, context);
			expect(await allergyLogs(tx, patientId)).toEqual([
				{ before: { allergyStatus: ALLERGY_STATUS.UNKNOWN, allergies: null }, after: PENICILLIN }
			]);

			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			const { id: nextId } = await startVisit(s.nurse, { patientId }, context);
			expect((await detail(s.nurse, nextId)).allergy).toEqual(PENICILLIN);
		});
	});

	it('diubah dari halaman pasien tanpa mengubah asesmen yang sudah ada', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			await saveAssessment(s.nurse, s.encounterId, { ...ASSESSMENT, ...PENICILLIN }, context);
			await updateAllergy(s.doctor, encounter.patientId, NO_ALLERGY, context);

			const { allergy, assessment } = await detail(s.nurse, s.encounterId);
			expect(allergy).toEqual({ allergyStatus: ALLERGY_STATUS.NONE, allergies: null });
			expect(assessment).toMatchObject(PENICILLIN);

			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			await expect(
				updateAllergy(outsider, encounter.patientId, PENICILLIN, context)
			).rejects.toThrow(NotFoundError);
		});
	});
});

describe('pasien pindah perusahaan (D-70)', () => {
	const NEW_COMPANY = 'CMP-BARU';
	const moved = () => patientInput(NEW_COMPANY, { employeeNumber: 'EMP-B1', department: 'Gudang' });

	async function setupMove(tx: Tx) {
		const s = await setup(tx);
		await insertTestClinic(tx, NEW_COMPANY);
		const newNurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, NEW_COMPANY);
		const { encounter } = await detail(s.nurse, s.encounterId);
		return { ...s, newNurse, patientId: encounter.patientId };
	}

	it('orang yang sama ditawarkan pindah; riwayat tetap satu dan klinik lama tidak lagi membukanya', async () => {
		await withRollback(async (tx) => {
			const s = await setupMove(tx);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);

			const offer: unknown = await registerAndStartVisit(s.newNurse, moved(), context).catch(
				(cause: unknown) => cause
			);
			expect(offer).toBeInstanceOf(DuplicatePatientError);
			expect(offer).toMatchObject({
				canConfirm: true,
				patients: [],
				others: [{ id: s.patientId, name: 'PASIEN TEST', companyName: 'PT CMP-ENC' }]
			});

			const { id: newId } = await transferAndStartVisit(s.newNurse, s.patientId, moved(), context);
			expect((await listPatientVisits(s.newNurse, s.patientId, TEST_LIST)).total).toBe(2);
			const old = await detail(s.newNurse, s.encounterId);
			expect(old.encounter.employeeNumber).toBe('EMP-T1');
			expect(Object.values(old.permissions).some(Boolean)).toBe(false);
			expect((await detail(s.newNurse, newId)).encounter.employeeNumber).toBe('EMP-B1');
			await expect(
				addAddendum(s.newNurse, s.encounterId, { text: 'x', reason: 'y' }, context)
			).rejects.toThrow(NotFoundError);
			expect(await listPatientTransfers(s.newNurse, s.patientId)).toMatchObject([
				{ fromCompanyName: 'PT CMP-ENC', toCompanyName: `PT ${NEW_COMPANY}` }
			]);

			await expect(getPatient(s.nurse, s.patientId, context)).rejects.toThrow(NotFoundError);
			expect((await detail(s.nurse, s.encounterId)).encounter.employeeNumber).toBe('EMP-T1');
			await expect(detail(s.nurse, newId)).rejects.toThrow(NotFoundError);
		});
	});

	it('kontak dan alergi ikut pindah; klinik lama tidak melihat alergi yang baru', async () => {
		await withRollback(async (tx) => {
			const s = await setupMove(tx);
			const contact = { phone: '0812 0000 0002', address: 'Jl. Contoh 2' };
			await updatePatient(s.nurse, s.patientId, patientInput(s.companyId, contact), context);
			const allergy = { allergyStatus: ALLERGY_STATUS.KNOWN, allergies: 'Penisilin' };
			await updateAllergy(s.nurse, s.patientId, allergy, context);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);

			const { id: newId } = await transferAndStartVisit(s.newNurse, s.patientId, moved(), context);
			expect(await getPatient(s.newNurse, s.patientId, context)).toMatchObject(contact);
			expect((await detail(s.newNurse, newId)).allergy).toEqual(allergy);
			expect((await detail(s.nurse, s.encounterId)).allergy).toBeNull();
		});
	});

	it('ditolak jika kunjungan di klinik lama masih berjalan atau identitasnya berbeda', async () => {
		await withRollback(async (tx) => {
			const s = await setupMove(tx);
			await expect(
				transferAndStartVisit(s.newNurse, s.patientId, moved(), context)
			).rejects.toThrow(/IHC sebelumnya/);
			expect((await getPatient(s.nurse, s.patientId, context)).companyId).toBe('CMP-ENC');

			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			const stranger = patientInput(NEW_COMPANY, { birthDate: '1990-01-16' });
			await expect(
				transferAndStartVisit(s.newNurse, s.patientId, stranger, context)
			).rejects.toThrow(NotFoundError);
		});
	});

	it('jadwal kontrol di klinik lama ditutup saat pasien pindah', async () => {
		await withRollback(async (tx) => {
			const s = await setupMove(tx);
			const dueOn = addDays(todayInJakarta(), 7);
			const control = { ...FINISH, outcome: OUTCOME.CONTROL, dueOn };
			await finishEncounter(s.nurse, s.encounterId, control, context);

			await transferAndStartVisit(s.newNurse, s.patientId, moved(), context);
			const rows = await tx
				.select({ status: followUpRecords.status, reason: followUpRecords.closeReason })
				.from(followUpRecords)
				.where(eq(followUpRecords.encounterId, s.encounterId));
			expect(rows).toEqual([{ status: 'CANCELLED', reason: 'Pasien pindah perusahaan.' }]);
		});
	});
});

describe('akses (ERR-17, AC-36)', () => {
	it('klinik lain mendapat 404 untuk melihat maupun mengubah', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			await expect(detail(outsider, s.encounterId)).rejects.toThrow(NotFoundError);
			await expect(finishEncounter(outsider, s.encounterId, FINISH, context)).rejects.toThrow(
				NotFoundError
			);
			const { encounter } = await detail(s.nurse, s.encounterId);
			await expect(
				startVisit(outsider, { patientId: encounter.patientId }, context)
			).rejects.toThrow(NotFoundError);
			expect((await listQueue(outsider, QUEUE_QUERY)).total).toBe(0);
			expect(await searchPatientsForVisit(outsider, 'EMP-T1')).toEqual([]);
			await expect(
				registerAndStartVisit(outsider, patientInput(s.companyId), context)
			).rejects.toThrow(NotFoundError);
		});
	});

	it('superadmin hanya melihat, dan aksesnya tercatat sekali per 30 menit', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const superadmin = await insertTestActor(tx, ROLE.SUPERADMIN);
			const first = await detail(superadmin, s.encounterId);
			await detail(superadmin, s.encounterId);
			expect(Object.values(first.permissions).some(Boolean)).toBe(false);

			const logs = await tx
				.select({ id: auditLogs.id })
				.from(auditLogs)
				.where(
					and(
						eq(auditLogs.action, AUDIT_ACTION.ENCOUNTER_VIEWED),
						eq(auditLogs.actorUserId, superadmin.userId)
					)
				);
			expect(logs).toHaveLength(1);
		});
	});
});

describe('daftar kunjungan', () => {
	// Kunjungan tambahan langsung ke tabel supaya test tidak lambat.
	async function insertVisits(
		tx: Tx,
		s: Awaited<ReturnType<typeof setup>>,
		total: number,
		status: string
	) {
		const { encounter } = await detail(s.nurse, s.encounterId);
		await tx.insert(ihcEncounters).values(
			Array.from({ length: total }, () => ({
				number: testDocumentNumber(),
				patientId: encounter.patientId,
				clinicId: encounter.clinicId,
				companyId: s.companyId,
				status,
				checkedInBy: s.nurse.userId,
				endedAt: new Date()
			}))
		);
	}

	it('antrean menaruh triase merah paling atas', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			const urgent = patientInput(s.companyId, { employeeNumber: 'EMP-T2', name: 'GAWAT' });
			const { id: urgentId } = await registerAndStartVisit(s.nurse, urgent, context);
			await saveAssessment(s.nurse, urgentId, { ...ASSESSMENT, triage: 'RED' }, context);
			const { encounters } = await listQueue(s.nurse, QUEUE_QUERY);
			expect(encounters.map((row) => row.id)).toEqual([urgentId, s.encounterId]);
		});
	});

	it('antrean disaring per triase, status, dan IHC', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await saveAssessment(s.nurse, s.encounterId, ASSESSMENT, context);
			const urgent = patientInput(s.companyId, { employeeNumber: 'EMP-T2', name: 'GAWAT' });
			const { id: urgentId } = await registerAndStartVisit(s.nurse, urgent, context);
			await saveAssessment(s.nurse, urgentId, { ...ASSESSMENT, triage: 'RED' }, context);
			const fresh = patientInput(s.companyId, { employeeNumber: 'EMP-T3', name: 'BARU DATANG' });
			const { id: freshId } = await registerAndStartVisit(s.nurse, fresh, context);
			const idsOf = async (query: Partial<typeof QUEUE_QUERY>) =>
				(await listQueue(s.nurse, { ...QUEUE_QUERY, ...query })).encounters.map((row) => row.id);
			const totalOf = async (query: Partial<typeof QUEUE_QUERY>) =>
				(await listQueue(s.nurse, { ...QUEUE_QUERY, ...query })).total;

			expect(await idsOf({ triage: TRIAGE.RED })).toEqual([urgentId]);
			expect(await idsOf({ triage: TRIAGE_FILTER_NONE })).toEqual([freshId]);
			expect(await totalOf({ triage: TRIAGE_FILTER_NONE })).toBe(1);
			expect(await totalOf({ status: ENCOUNTER_STATUS.IN_NURSING })).toBe(3);
			expect(await totalOf({ status: ENCOUNTER_STATUS.WAITING_DOCTOR })).toBe(0);
			expect(await totalOf({ companyId: s.companyId })).toBe(3);
			expect(await totalOf({ companyId: 'CMP-LAIN' })).toBe(0);
		});
	});

	it('riwayat disaring per status, hasil, dan IHC', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			const totalOf = async (query: Partial<typeof HISTORY_QUERY>) =>
				(await listVisitHistory(s.nurse, { ...HISTORY_QUERY, ...query })).total;

			expect(await totalOf({ status: ENCOUNTER_STATUS.FINISHED })).toBe(1);
			expect(await totalOf({ status: ENCOUNTER_STATUS.CANCELLED })).toBe(0);
			expect(await totalOf({ outcome: OUTCOME.DISCHARGED })).toBe(1);
			expect(await totalOf({ outcome: OUTCOME.REFERRED })).toBe(0);
			expect(await totalOf({ companyId: 'CMP-LAIN' })).toBe(0);
		});
	});

	it('riwayat disaring per tanggal dan pencarian', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			const today = todayInJakarta();
			const totalOf = async (query: Partial<typeof HISTORY_QUERY>) =>
				(await listVisitHistory(s.nurse, { ...HISTORY_QUERY, ...query })).total;
			expect(await totalOf({ range: { from: today, until: today } })).toBe(1);
			expect(await totalOf({ range: { from: null, until: addDays(today, -1) } })).toBe(0);
			expect(await totalOf({ search: 'emp-t1' })).toBe(1);
			expect(await totalOf({ search: 'tidak ada' })).toBe(0);
		});
	});

	it('jumlah query daftar sama untuk 1 dan 50 baris', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			const queue = () => listQueue(s.nurse, QUEUE_QUERY);
			const history = () => listVisitHistory(s.nurse, HISTORY_QUERY);
			const patientVisits = () => listPatientVisits(s.nurse, encounter.patientId, TEST_LIST);

			await insertVisits(tx, s, 1, ENCOUNTER_STATUS.FINISHED);
			const before = [
				await countQueries(queue),
				await countQueries(history),
				await countQueries(patientVisits)
			];
			await insertVisits(tx, s, 49, ENCOUNTER_STATUS.FINISHED);
			await insertVisits(tx, s, 49, ENCOUNTER_STATUS.IN_NURSING);
			const after = [
				await countQueries(queue),
				await countQueries(history),
				await countQueries(patientVisits)
			];
			expect(after).toEqual(before);
			expect((await queue()).encounters).toHaveLength(50);
			expect((await history()).visits).toHaveLength(50);
		});
	});

	it('jumlah query pencarian pasien dan jadwal kontrol sama untuk 1 dan 50 baris', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			const search = () => searchPatientsForVisit(s.nurse, 'PASIEN TEST');
			const followUps = () => listOpenFollowUps(s.nurse, TEST_LIST);
			const insertRows = async (total: number) => {
				await tx.insert(patients).values(
					Array.from({ length: total }, () => ({
						companyId: s.companyId,
						name: 'PASIEN TEST',
						birthDate: '1990-01-15',
						sex: SEX.MALE,
						createdBy: s.nurse.userId
					}))
				);
				const visits = await tx
					.insert(ihcEncounters)
					.values(
						Array.from({ length: total }, () => ({
							number: testDocumentNumber(),
							patientId: encounter.patientId,
							clinicId: encounter.clinicId,
							companyId: s.companyId,
							status: ENCOUNTER_STATUS.FINISHED,
							checkedInBy: s.nurse.userId
						}))
					)
					.$returningId();
				await tx.insert(followUpRecords).values(
					visits.map((visit) => ({
						encounterId: visit.id,
						dueOn: addDays(todayInJakarta(), 1),
						status: FOLLOW_UP_STATUS.SCHEDULED
					}))
				);
			};

			await insertRows(1);
			const before = [await countQueries(search), await countQueries(followUps)];
			await insertRows(49);
			const after = [await countQueries(search), await countQueries(followUps)];
			expect(after).toEqual(before);
			expect(await search()).toHaveLength(PATIENT_SEARCH_LIMIT);
			expect((await followUps()).followUps).toHaveLength(50);
		});
	});

	it('membuka biodata pasien tercatat sekali di audit', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const { encounter } = await detail(s.nurse, s.encounterId);
			await getPatient(s.nurse, encounter.patientId, context);
			await getPatient(s.nurse, encounter.patientId, context);
			const views = await tx
				.select({ id: auditLogs.id })
				.from(auditLogs)
				.where(
					and(
						eq(auditLogs.action, PATIENT_AUDIT_ACTION.PATIENT_VIEWED),
						eq(auditLogs.entityId, String(encounter.patientId))
					)
				);
			expect(views).toHaveLength(1);
		});
	});
});
