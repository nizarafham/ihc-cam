import { companyFilterOf } from '#lib/features/account/grants.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import type { PatientInput } from '#lib/features/patient/schema.ts';
import {
	lockPatient,
	registerPatient,
	requirePatient,
	searchPatients,
	transferPatient,
	type Patient
} from '#lib/features/patient/service.server.ts';
import { auditActor, type RequestContext } from '#lib/server/audit.ts';
import {
	DOCUMENT_PREFIX,
	nextDocumentNumber,
	type CreatedDocument
} from '#lib/server/document-number.ts';
import { listWindow, type ListQuery, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { requireEncounter } from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import {
	ACTIVE_STATUSES,
	AUDIT_ACTION,
	AUDIT_ENTITY,
	ENCOUNTER_STATUS,
	ENDED_STATUSES,
	FOLLOW_UP_STATUS,
	type EncounterStatus,
	type Outcome,
	type TriageFilter
} from './constants.ts';
import { visitDurations } from './durations.ts';
import { cancelFollowUpsOnTransfer, completeFollowUp } from './follow-up.server.ts';
import * as repository from './repository.server.ts';
import type { VisitHistoryFilter } from './repository.server.ts';

const companyScope = (actor: Actor) => {
	const filter = companyFilterOf(actor.grants);
	return { companyIds: filter.all ? null : filter.companyIds };
};

// ---- Mulai kunjungan

async function startFor(
	tx: Tx,
	actor: Actor,
	patient: Patient,
	context: RequestContext,
	followUpId?: number
): Promise<CreatedDocument> {
	if (!patient.clinicIsActive) throw new ValidationError('IHC ini sudah nonaktif.');
	const active = await repository.findEncounterOfPatient(tx, patient.id, ACTIVE_STATUSES);
	if (active) {
		throw new ConflictError(
			`${patient.name} masih punya kunjungan yang berjalan (${active.number}). Selesaikan dulu.`
		);
	}
	const now = new Date();
	const number = await nextDocumentNumber(tx, DOCUMENT_PREFIX.ENCOUNTER, patient.companyId, now);
	const encounterId = await repository.insertEncounter(tx, {
		number,
		patientId: patient.id,
		clinicId: patient.clinicId,
		companyId: patient.companyId,
		employeeNumber: patient.employeeNumber,
		department: patient.department,
		jobTitle: patient.jobTitle,
		workLocation: patient.workLocation,
		status: ENCOUNTER_STATUS.IN_NURSING,
		checkedInBy: actor.userId,
		checkedInAt: now
	});
	await repository.insertEvent(tx, {
		encounterId,
		fromStatus: null,
		toStatus: ENCOUNTER_STATUS.IN_NURSING,
		actorUserId: actor.userId,
		note: null,
		createdAt: now
	});
	if (followUpId) {
		await completeFollowUp(tx, actor, followUpId, { encounterId, patientId: patient.id });
	}
	await auditEncounter(
		tx,
		actor,
		context,
		{ id: encounterId, companyId: patient.companyId, patientId: patient.id },
		{ action: AUDIT_ACTION.ENCOUNTER_STARTED, after: { number, followUpId: followUpId ?? null } }
	);
	return { id: encounterId, number };
}

export async function startVisit(
	actor: Actor,
	input: { patientId: number; followUpId?: number },
	context: RequestContext
): Promise<CreatedDocument> {
	return db.transaction(async (tx) => {
		const patient = await lockPatient(tx, actor, input.patientId);
		return startFor(tx, actor, patient, context, input.followUpId);
	});
}

export async function registerAndStartVisit(
	actor: Actor,
	input: PatientInput,
	context: RequestContext
): Promise<CreatedDocument> {
	return db.transaction(async (tx) => {
		const patient = await registerPatient(tx, actor, input, context);
		return startFor(tx, actor, patient, context);
	});
}

// Pasien dari perusahaan lain dipindahkan ke perusahaan di form, lalu kunjungannya dimulai (D-70).
// Kunjungan di klinik lama harus sudah selesai, supaya tidak ada kunjungan yang tidak bisa dibuka siapa pun.
export async function transferAndStartVisit(
	actor: Actor,
	patientId: number,
	input: PatientInput,
	context: RequestContext
): Promise<CreatedDocument> {
	return db.transaction(async (tx) => {
		const patient = await transferPatient(tx, actor, patientId, input, context);
		if (await repository.findEncounterOfPatient(tx, patientId, ACTIVE_STATUSES)) {
			throw new ConflictError(
				`${patient.name} masih punya kunjungan yang berjalan di IHC sebelumnya. Minta IHC itu menyelesaikannya dulu.`
			);
		}
		await cancelFollowUpsOnTransfer(tx, actor, patientId, context);
		return startFor(tx, actor, patient, context);
	});
}

// Hasil pencarian pasien beserta jadwal kontrolnya yang masih terbuka.
export async function searchPatientsForVisit(actor: Actor, search: string) {
	const patients = await searchPatients(actor, search);
	const followUps = await repository.listFollowUpsOfPatients(
		db,
		patients.map((patient) => patient.id),
		FOLLOW_UP_STATUS.SCHEDULED
	);
	return patients.map((patient) => ({
		...patient,
		followUp: followUps.find((followUp) => followUp.patientId === patient.id) ?? null
	}));
}

// ---- Baca

export type QueueQuery = ListQuery & {
	status: EncounterStatus | null;
	triage: TriageFilter | null;
	companyId: string | null;
};

export async function listQueue(
	actor: Actor,
	{ status, triage, companyId, range, paging }: QueueQuery
) {
	const statuses = status ? [status] : ACTIVE_STATUSES;
	const filter = { ...companyScope(actor), statuses, companyId, triage, range };
	const [encounters, total] = await Promise.all([
		repository.listEncountersByStatus(db, { ...filter, ...listWindow(paging) }),
		repository.countEncountersByStatus(db, filter)
	]);
	return { encounters, total };
}

export type VisitHistoryQuery = ListQuery & {
	search: string;
	status: EncounterStatus | null;
	outcome: Outcome | null;
	companyId: string | null;
};

export async function listVisitHistory(
	actor: Actor,
	{ search, status, outcome, companyId, range, paging }: VisitHistoryQuery
) {
	return pageOfHistory(
		{
			...companyScope(actor),
			statuses: status ? [status] : ENDED_STATUSES,
			patientId: null,
			companyId,
			outcome,
			search,
			range
		},
		paging
	);
}

// Untuk PIC: hanya kunjungan selesai di perusahaannya, dengan tanggal dan hasil saja.
// Keluhan, diagnosis, obat, dan catatan tidak pernah dikirim (D-75).
export async function listVisitOutcomes(
	actor: Actor,
	{ search, range, paging }: ListQuery & { search: string }
) {
	const { visits, total } = await pageOfHistory(
		{
			...companyScope(actor),
			statuses: [ENCOUNTER_STATUS.FINISHED],
			patientId: null,
			companyId: null,
			outcome: null,
			search,
			range
		},
		paging
	);
	return {
		visits: visits.map((visit) => ({
			id: visit.id,
			patientName: visit.patientName,
			employeeNumber: visit.employeeNumber,
			department: visit.department,
			checkedInAt: visit.checkedInAt,
			endedAt: visit.endedAt,
			outcome: visit.outcome as Outcome | null
		})),
		total
	};
}

// Semua kunjungan satu pasien, termasuk yang masih berjalan dan yang di perusahaan sebelumnya (D-70).
export async function listPatientVisits(
	actor: Actor,
	patientId: number,
	{ range, paging }: ListQuery
) {
	await requirePatient(db, actor, patientId);
	return pageOfHistory(
		{
			companyIds: null,
			statuses: [...ACTIVE_STATUSES, ...ENDED_STATUSES],
			patientId,
			companyId: null,
			outcome: null,
			search: '',
			range
		},
		paging
	);
}

async function pageOfHistory(filter: VisitHistoryFilter, paging: Paging) {
	const [visits, total] = await Promise.all([
		repository.listVisitHistory(db, { ...filter, ...listWindow(paging) }),
		repository.countVisitHistory(db, filter)
	]);
	return { visits, total };
}

// Nomor di URL diubah ke id. Scope tetap dicek oleh service yang memakai id itu.
export async function findEncounterId(number: string): Promise<number> {
	const id = await repository.findEncounterIdByNumber(db, number);
	if (!id) throw new NotFoundError();
	return id;
}

export async function getEncounter(actor: Actor, encounterId: number, context: RequestContext) {
	const { permissions, allergyStatus, allergies, ...encounter } = await requireEncounter(
		db,
		actor,
		encounterId
	);
	const [assessment, soap, diagnoses, notes, events, followUp, controlOf] = await Promise.all([
		repository.findAssessment(db, encounterId),
		repository.findSoap(db, encounterId),
		repository.listDiagnoses(db, encounterId),
		repository.listNotes(db, encounterId),
		repository.listEvents(db, encounterId),
		repository.findFollowUpOfEncounter(db, encounterId),
		repository.findControlSource(db, encounterId)
	]);
	await recordViewOnce({
		...auditActor(actor, context),
		action: AUDIT_ACTION.ENCOUNTER_VIEWED,
		entityType: AUDIT_ENTITY.ENCOUNTER,
		entityId: String(encounterId),
		companyId: encounter.companyId,
		patientId: String(encounter.patientId)
	});
	return {
		encounter,
		// Alergi yang berlaku sekarang. Setelah pasien pindah perusahaan, kunjungan lama hanya
		// menampilkan alergi yang tercatat di asesmennya (D-70, D-84).
		allergy:
			encounter.patientCompanyId === encounter.companyId ? { allergyStatus, allergies } : null,
		permissions,
		assessment,
		soap,
		diagnoses,
		notes,
		events,
		followUp,
		controlOf,
		durations: visitDurations(
			{ startedAt: encounter.checkedInAt, endedAt: encounter.endedAt },
			events,
			new Date()
		)
	};
}
