import { and, asc, count, desc, eq, inArray, isNull, like, or, sql } from 'drizzle-orm';
import type { AllergyStatus } from '#lib/features/patient/constants.ts';
import type { DateRange, ListWindow } from '#lib/list-query.ts';
import { alias } from 'drizzle-orm/mysql-core';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { dateInRange, timeInRange } from '#lib/server/db/date-range.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	clinics,
	diagnoses,
	dispensings,
	encounterEvents,
	encounterProcedures,
	encounterNotes,
	fitnessStatusChanges,
	followUpRecords,
	icd10Codes,
	ihcEncounters,
	nursingAssessments,
	patients,
	soapNotes,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';
import {
	TRIAGE_FILTER_NONE,
	type DiagnosisKind,
	type EncounterStatus,
	type FollowUpStatus,
	type NoteKind,
	type Outcome,
	type Triage,
	type TriageFilter,
	type WorkRelatedness
} from './constants.ts';

const doctors = alias(user, 'doctors');
const starters = alias(user, 'starters');
const enders = alias(user, 'enders');

// companyIds null = semua perusahaan (role global).
export type CompanyScope = { companyIds: string[] | null };

const inScope = (scope: CompanyScope) =>
	scope.companyIds ? inArray(ihcEncounters.companyId, scope.companyIds) : undefined;

// ---- Kunjungan

export async function insertEncounter(
	db: DbOrTx,
	values: {
		number: string;
		patientId: number;
		clinicId: number;
		companyId: string;
		employeeNumber: string | null;
		department: string | null;
		jobTitle: string | null;
		workLocation: string | null;
		status: EncounterStatus;
		checkedInBy: string;
		checkedInAt: Date;
	}
): Promise<number> {
	const [row] = await db.insert(ihcEncounters).values(values).$returningId();
	if (!row) throw new Error('Insert ihc_encounters tidak mengembalikan id');
	return row.id;
}

const stateColumns = {
	id: ihcEncounters.id,
	patientId: ihcEncounters.patientId,
	clinicId: ihcEncounters.clinicId,
	companyId: ihcEncounters.companyId,
	status: ihcEncounters.status,
	doctorId: ihcEncounters.doctorId,
	isWorkAccident: ihcEncounters.isWorkAccident
};

// Hanya baris kunjungan yang dikunci, tanpa join, supaya baris master tidak ikut terkunci.
export async function lockEncounter(tx: Tx, encounterId: number) {
	const [row] = await tx
		.select(stateColumns)
		.from(ihcEncounters)
		.where(eq(ihcEncounters.id, encounterId))
		.for('update');
	return row;
}

export async function findEncounterById(db: DbOrTx, encounterId: number) {
	const [row] = await db
		.select({
			...stateColumns,
			number: ihcEncounters.number,
			patientName: patients.name,
			patientCompanyId: patients.companyId,
			employeeNumber: ihcEncounters.employeeNumber,
			birthDate: patients.birthDate,
			sex: patients.sex,
			department: ihcEncounters.department,
			jobTitle: ihcEncounters.jobTitle,
			workLocation: ihcEncounters.workLocation,
			allergyStatus: patients.allergyStatus,
			allergies: patients.allergies,
			clinicName: clinics.name,
			companyName: clinics.companyName,
			checkedInAt: ihcEncounters.checkedInAt,
			starterName: starters.name,
			doctorName: doctors.name,
			outcome: ihcEncounters.outcome,
			closingNote: ihcEncounters.closingNote,
			endedAt: ihcEncounters.endedAt,
			enderName: enders.name
		})
		.from(ihcEncounters)
		.innerJoin(patients, eq(patients.id, ihcEncounters.patientId))
		.innerJoin(clinics, eq(clinics.id, ihcEncounters.clinicId))
		.innerJoin(starters, eq(starters.id, ihcEncounters.checkedInBy))
		.leftJoin(doctors, eq(doctors.id, ihcEncounters.doctorId))
		.leftJoin(enders, eq(enders.id, ihcEncounters.endedBy))
		.where(eq(ihcEncounters.id, encounterId));
	return row;
}

export async function findEncounterIdByNumber(db: DbOrTx, number: string) {
	const [row] = await db
		.select({ id: ihcEncounters.id })
		.from(ihcEncounters)
		.where(eq(ihcEncounters.number, number));
	return row?.id;
}

export async function findEncounterOfPatient(
	db: DbOrTx,
	patientId: number,
	statuses: readonly EncounterStatus[]
) {
	const [row] = await db
		.select({ id: ihcEncounters.id, number: ihcEncounters.number })
		.from(ihcEncounters)
		.where(
			and(eq(ihcEncounters.patientId, patientId), inArray(ihcEncounters.status, [...statuses]))
		)
		.limit(1);
	return row;
}

export type EncounterChanges = Partial<{
	status: EncounterStatus;
	doctorId: string;
	isWorkAccident: boolean;
	outcome: Outcome;
	closingNote: string;
	endedBy: string;
	endedAt: Date;
}>;

export async function updateEncounter(
	db: DbOrTx,
	encounterId: number,
	values: EncounterChanges,
	updatedBy: string
) {
	await db
		.update(ihcEncounters)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(ihcEncounters.id, encounterId));
}

const listColumns = {
	id: ihcEncounters.id,
	number: ihcEncounters.number,
	patientId: ihcEncounters.patientId,
	patientName: patients.name,
	employeeNumber: ihcEncounters.employeeNumber,
	department: ihcEncounters.department,
	clinicName: clinics.name,
	status: ihcEncounters.status,
	isWorkAccident: ihcEncounters.isWorkAccident,
	doctorName: doctors.name,
	checkedInAt: ihcEncounters.checkedInAt
};

// Merah paling atas, lalu kuning. Sisanya, termasuk yang belum diasesmen, urut waktu datang.
const triageRank = sql`case ${nursingAssessments.triage} when 'RED' then 0 when 'YELLOW' then 1 else 2 end`;

const QUEUE_ORDER: SortOptions = {
	no: [
		[triageRank, asc],
		[ihcEncounters.checkedInAt, asc],
		[ihcEncounters.id, asc]
	],
	tanggal: [
		[ihcEncounters.checkedInAt, asc],
		[ihcEncounters.id, asc]
	]
};

export type QueueFilter = CompanyScope & {
	statuses: readonly EncounterStatus[];
	// Satu IHC pilihan user, di dalam scope-nya.
	companyId: string | null;
	triage: TriageFilter | null;
	range: DateRange;
};

function triageCondition(triage: TriageFilter | null) {
	if (!triage) return undefined;
	if (triage === TRIAGE_FILTER_NONE) return isNull(nursingAssessments.triage);
	return eq(nursingAssessments.triage, triage);
}

// Query yang memakai kondisi ini harus left join nursingAssessments.
function queueCondition(filter: QueueFilter) {
	return and(
		inScope(filter),
		inArray(ihcEncounters.status, [...filter.statuses]),
		filter.companyId ? eq(ihcEncounters.companyId, filter.companyId) : undefined,
		triageCondition(filter.triage),
		timeInRange(ihcEncounters.checkedInAt, filter.range)
	);
}

export async function listEncountersByStatus(db: DbOrTx, filter: QueueFilter & ListWindow) {
	return db
		.select({ ...listColumns, triage: nursingAssessments.triage })
		.from(ihcEncounters)
		.innerJoin(patients, eq(patients.id, ihcEncounters.patientId))
		.innerJoin(clinics, eq(clinics.id, ihcEncounters.clinicId))
		.leftJoin(nursingAssessments, eq(nursingAssessments.encounterId, ihcEncounters.id))
		.leftJoin(doctors, eq(doctors.id, ihcEncounters.doctorId))
		.where(queueCondition(filter))
		.orderBy(...sortOrder(QUEUE_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countEncountersByStatus(db: DbOrTx, filter: QueueFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(ihcEncounters)
		.leftJoin(nursingAssessments, eq(nursingAssessments.encounterId, ihcEncounters.id))
		.where(queueCondition(filter));
	return row?.total ?? 0;
}

export type VisitHistoryFilter = CompanyScope & {
	statuses: readonly EncounterStatus[];
	patientId: number | null;
	// Satu IHC pilihan user, di dalam scope-nya.
	companyId: string | null;
	outcome: Outcome | null;
	search: string;
	// Tanggal datang.
	range: DateRange;
};

const HISTORY_ORDER: SortOptions = {
	no: [
		[ihcEncounters.checkedInAt, desc],
		[ihcEncounters.id, desc]
	],
	tanggal: [
		[ihcEncounters.checkedInAt, asc],
		[ihcEncounters.id, asc]
	],
	selesai: [
		[ihcEncounters.endedAt, asc],
		[ihcEncounters.id, asc]
	]
};

function historyCondition(filter: VisitHistoryFilter) {
	const pattern = containsPattern(filter.search);
	return and(
		inScope(filter),
		inArray(ihcEncounters.status, [...filter.statuses]),
		filter.patientId ? eq(ihcEncounters.patientId, filter.patientId) : undefined,
		filter.companyId ? eq(ihcEncounters.companyId, filter.companyId) : undefined,
		filter.outcome ? eq(ihcEncounters.outcome, filter.outcome) : undefined,
		filter.search
			? or(like(ihcEncounters.employeeNumber, pattern), like(patients.name, pattern))
			: undefined,
		timeInRange(ihcEncounters.checkedInAt, filter.range)
	);
}

export async function listVisitHistory(db: DbOrTx, filter: VisitHistoryFilter & ListWindow) {
	return db
		.select({
			...listColumns,
			outcome: ihcEncounters.outcome,
			endedAt: ihcEncounters.endedAt,
			enderName: enders.name
		})
		.from(ihcEncounters)
		.innerJoin(patients, eq(patients.id, ihcEncounters.patientId))
		.innerJoin(clinics, eq(clinics.id, ihcEncounters.clinicId))
		.leftJoin(doctors, eq(doctors.id, ihcEncounters.doctorId))
		.leftJoin(enders, eq(enders.id, ihcEncounters.endedBy))
		.where(historyCondition(filter))
		.orderBy(...sortOrder(HISTORY_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countVisitHistory(db: DbOrTx, filter: VisitHistoryFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(ihcEncounters)
		.innerJoin(patients, eq(patients.id, ihcEncounters.patientId))
		.where(historyCondition(filter));
	return row?.total ?? 0;
}

// Obat yang sudah diberikan dan belum dibatalkan menghalangi pembatalan kunjungan.
export async function hasActiveDispensing(db: DbOrTx, encounterId: number): Promise<boolean> {
	const [row] = await db
		.select({ id: dispensings.id })
		.from(dispensings)
		.where(and(eq(dispensings.encounterId, encounterId), isNull(dispensings.cancelledAt)))
		.limit(1);
	return row !== undefined;
}

// Tindakan yang belum dibatalkan juga menghalangi pembatalan kunjungan (D-73).
export async function hasActiveProcedure(db: DbOrTx, encounterId: number): Promise<boolean> {
	const [row] = await db
		.select({ id: encounterProcedures.id })
		.from(encounterProcedures)
		.where(
			and(eq(encounterProcedures.encounterId, encounterId), isNull(encounterProcedures.cancelledAt))
		)
		.limit(1);
	return row !== undefined;
}

// ---- Perpindahan status (append-only)

export async function insertEvent(
	db: DbOrTx,
	values: {
		encounterId: number;
		fromStatus: EncounterStatus | null;
		toStatus: EncounterStatus;
		actorUserId: string;
		note: string | null;
		createdAt: Date;
	}
) {
	await db.insert(encounterEvents).values(values);
}

export async function listEvents(db: DbOrTx, encounterId: number) {
	return db
		.select({
			id: encounterEvents.id,
			fromStatus: encounterEvents.fromStatus,
			toStatus: encounterEvents.toStatus,
			actorName: user.name,
			note: encounterEvents.note,
			createdAt: encounterEvents.createdAt
		})
		.from(encounterEvents)
		.innerJoin(user, eq(user.id, encounterEvents.actorUserId))
		.where(eq(encounterEvents.encounterId, encounterId))
		.orderBy(asc(encounterEvents.id));
}

// ---- Asesmen perawat

export type AssessmentValues = {
	triage: Triage;
	chiefComplaint: string;
	history: string | null;
	allergyStatus: AllergyStatus;
	allergies: string | null;
	routineMedication: string | null;
	workRisk: string | null;
	systolic: number | null;
	diastolic: number | null;
	pulse: number | null;
	respiratoryRate: number | null;
	temperature: string | null;
	oxygenSaturation: number | null;
	weightKg: string | null;
	heightCm: string | null;
};

export async function findAssessment(db: DbOrTx, encounterId: number) {
	const [row] = await db
		.select({
			triage: nursingAssessments.triage,
			chiefComplaint: nursingAssessments.chiefComplaint,
			history: nursingAssessments.history,
			allergyStatus: nursingAssessments.allergyStatus,
			allergies: nursingAssessments.allergies,
			routineMedication: nursingAssessments.routineMedication,
			workRisk: nursingAssessments.workRisk,
			systolic: nursingAssessments.systolic,
			diastolic: nursingAssessments.diastolic,
			pulse: nursingAssessments.pulse,
			respiratoryRate: nursingAssessments.respiratoryRate,
			temperature: nursingAssessments.temperature,
			oxygenSaturation: nursingAssessments.oxygenSaturation,
			weightKg: nursingAssessments.weightKg,
			heightCm: nursingAssessments.heightCm,
			updatedAt: nursingAssessments.updatedAt,
			updatedByName: user.name
		})
		.from(nursingAssessments)
		.innerJoin(user, eq(user.id, nursingAssessments.updatedBy))
		.where(eq(nursingAssessments.encounterId, encounterId));
	return row;
}

export async function saveAssessment(
	db: DbOrTx,
	encounterId: number,
	values: AssessmentValues & { updatedBy: string; updatedAt: Date }
) {
	// Penyimpan pertama menjadi pembuat; simpan berikutnya hanya mengganti pengubah (D-77).
	await db
		.insert(nursingAssessments)
		.values({ ...values, encounterId, createdBy: values.updatedBy, createdAt: values.updatedAt })
		.onDuplicateKeyUpdate({ set: values });
}

// ---- SOAP dan diagnosis

export type SoapValues = {
	subjective: string;
	objective: string;
	assessment: string;
	plan: string;
	workRelatedness: WorkRelatedness;
};

export async function findSoap(db: DbOrTx, encounterId: number) {
	const [row] = await db
		.select({
			subjective: soapNotes.subjective,
			objective: soapNotes.objective,
			assessment: soapNotes.assessment,
			plan: soapNotes.plan,
			workRelatedness: soapNotes.workRelatedness,
			updatedAt: soapNotes.updatedAt,
			updatedByName: user.name
		})
		.from(soapNotes)
		.innerJoin(user, eq(user.id, soapNotes.updatedBy))
		.where(eq(soapNotes.encounterId, encounterId));
	return row;
}

export async function saveSoap(
	db: DbOrTx,
	encounterId: number,
	values: SoapValues & { updatedBy: string; updatedAt: Date }
) {
	await db
		.insert(soapNotes)
		.values({ ...values, encounterId, createdBy: values.updatedBy, createdAt: values.updatedAt })
		.onDuplicateKeyUpdate({ set: values });
}

export async function listDiagnoses(db: DbOrTx, encounterId: number) {
	return db
		.select({
			id: diagnoses.id,
			kind: diagnoses.kind,
			icd10Code: diagnoses.icd10Code,
			name: diagnoses.name
		})
		.from(diagnoses)
		.where(eq(diagnoses.encounterId, encounterId))
		.orderBy(asc(diagnoses.kind), asc(diagnoses.id));
}

// Hanya dipanggil sebelum kunjungan selesai; setelah itu diagnosis terkunci.
export async function replaceDiagnoses(
	tx: Tx,
	encounterId: number,
	rows: { kind: DiagnosisKind; icd10Code: string; name: string }[]
) {
	await tx.delete(diagnoses).where(eq(diagnoses.encounterId, encounterId));
	if (rows.length === 0) return;
	await tx.insert(diagnoses).values(rows.map((row) => ({ ...row, encounterId })));
}

export async function listIcd10Codes(db: DbOrTx, codes?: string[]) {
	if (codes?.length === 0) return [];
	return db
		.select({ code: icd10Codes.code, name: icd10Codes.name })
		.from(icd10Codes)
		.where(codes ? inArray(icd10Codes.code, codes) : undefined)
		.orderBy(asc(icd10Codes.code));
}

// ---- Catatan (append-only)

export async function insertNote(
	db: DbOrTx,
	values: {
		encounterId: number;
		kind: NoteKind;
		text: string;
		reason: string | null;
		authorUserId: string;
	}
) {
	await db.insert(encounterNotes).values(values);
}

export async function listNotes(db: DbOrTx, encounterId: number) {
	return db
		.select({
			id: encounterNotes.id,
			kind: encounterNotes.kind,
			text: encounterNotes.text,
			reason: encounterNotes.reason,
			authorName: user.name,
			createdAt: encounterNotes.createdAt
		})
		.from(encounterNotes)
		.innerJoin(user, eq(user.id, encounterNotes.authorUserId))
		.where(eq(encounterNotes.encounterId, encounterId))
		.orderBy(asc(encounterNotes.id));
}

// ---- Jadwal kontrol

export async function insertFollowUp(
	db: DbOrTx,
	values: { encounterId: number; dueOn: string; status: FollowUpStatus }
) {
	await db.insert(followUpRecords).values(values);
}

export async function lockFollowUp(tx: Tx, followUpId: number) {
	const [row] = await tx
		.select({
			id: followUpRecords.id,
			status: followUpRecords.status,
			encounterId: followUpRecords.encounterId
		})
		.from(followUpRecords)
		.where(eq(followUpRecords.id, followUpId))
		.for('update');
	return row;
}

export async function updateFollowUp(
	db: DbOrTx,
	followUpId: number,
	values: {
		status: FollowUpStatus;
		closedBy: string;
		closedAt: Date;
		visitEncounterId?: number;
		closeReason?: string;
	}
) {
	await db.update(followUpRecords).set(values).where(eq(followUpRecords.id, followUpId));
}

// Hanya jadwal yang masih berstatus `from` yang berubah.
export async function updateFollowUpsIf(
	db: DbOrTx,
	followUpIds: number[],
	from: FollowUpStatus,
	values: { status: FollowUpStatus; closedBy: string; closedAt: Date; closeReason: string }
) {
	if (followUpIds.length === 0) return;
	await db
		.update(followUpRecords)
		.set(values)
		.where(and(inArray(followUpRecords.id, followUpIds), eq(followUpRecords.status, from)));
}

export async function findFollowUpOfEncounter(db: DbOrTx, encounterId: number) {
	const [row] = await db
		.select({
			id: followUpRecords.id,
			dueOn: followUpRecords.dueOn,
			status: followUpRecords.status,
			visitEncounterId: followUpRecords.visitEncounterId,
			closeReason: followUpRecords.closeReason
		})
		.from(followUpRecords)
		.where(eq(followUpRecords.encounterId, encounterId));
	return row;
}

// Kunjungan asal, jika kunjungan ini adalah kontrol (D-62).
export async function findControlSource(db: DbOrTx, visitEncounterId: number) {
	const [row] = await db
		.select({ encounterNumber: ihcEncounters.number, dueOn: followUpRecords.dueOn })
		.from(followUpRecords)
		.innerJoin(ihcEncounters, eq(ihcEncounters.id, followUpRecords.encounterId))
		.where(eq(followUpRecords.visitEncounterId, visitEncounterId));
	return row;
}

export type FollowUpFilter = CompanyScope & { status: FollowUpStatus; range: DateRange };

function followUpCondition(filter: FollowUpFilter) {
	return and(
		inScope(filter),
		eq(followUpRecords.status, filter.status),
		dateInRange(followUpRecords.dueOn, filter.range)
	);
}

const FOLLOW_UP_ORDER: SortOptions = {
	no: [
		[followUpRecords.dueOn, asc],
		[followUpRecords.id, asc]
	],
	tanggal: [
		[followUpRecords.dueOn, asc],
		[followUpRecords.id, asc]
	]
};

export async function listFollowUps(db: DbOrTx, filter: FollowUpFilter & ListWindow) {
	return db
		.select({
			id: followUpRecords.id,
			dueOn: followUpRecords.dueOn,
			encounterNumber: ihcEncounters.number,
			patientId: patients.id,
			patientName: patients.name,
			employeeNumber: ihcEncounters.employeeNumber,
			clinicName: clinics.name
		})
		.from(followUpRecords)
		.innerJoin(ihcEncounters, eq(ihcEncounters.id, followUpRecords.encounterId))
		.innerJoin(patients, eq(patients.id, ihcEncounters.patientId))
		.innerJoin(clinics, eq(clinics.id, ihcEncounters.clinicId))
		.where(followUpCondition(filter))
		.orderBy(...sortOrder(FOLLOW_UP_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countFollowUps(db: DbOrTx, filter: FollowUpFilter) {
	const [row] = await db
		.select({ total: count() })
		.from(followUpRecords)
		.innerJoin(ihcEncounters, eq(ihcEncounters.id, followUpRecords.encounterId))
		.where(followUpCondition(filter));
	return row?.total ?? 0;
}

export async function listFollowUpsOfPatients(
	db: DbOrTx,
	patientIds: number[],
	status: FollowUpStatus
) {
	if (patientIds.length === 0) return [];
	return db
		.select({
			id: followUpRecords.id,
			dueOn: followUpRecords.dueOn,
			patientId: ihcEncounters.patientId,
			companyId: ihcEncounters.companyId
		})
		.from(followUpRecords)
		.innerJoin(ihcEncounters, eq(ihcEncounters.id, followUpRecords.encounterId))
		.where(and(inArray(ihcEncounters.patientId, patientIds), eq(followUpRecords.status, status)))
		.orderBy(asc(followUpRecords.dueOn), asc(followUpRecords.id));
}

// ---- Status kelayakan kerja (append-only)

export async function insertFitnessChange(
	db: DbOrTx,
	values: {
		patientId: number;
		encounterId: number;
		mcuEncounterId: string | null;
		statusBefore: string;
		statusAfter: string;
		reason: string;
		decidedBy: string;
	}
) {
	await db.insert(fitnessStatusChanges).values(values);
}

export async function listFitnessChanges(db: DbOrTx, patientId: number) {
	return db
		.select({
			id: fitnessStatusChanges.id,
			encounterNumber: ihcEncounters.number,
			statusBefore: fitnessStatusChanges.statusBefore,
			statusAfter: fitnessStatusChanges.statusAfter,
			reason: fitnessStatusChanges.reason,
			decidedAt: fitnessStatusChanges.decidedAt,
			deciderName: user.name
		})
		.from(fitnessStatusChanges)
		.innerJoin(ihcEncounters, eq(ihcEncounters.id, fitnessStatusChanges.encounterId))
		.innerJoin(user, eq(user.id, fitnessStatusChanges.decidedBy))
		.where(eq(fitnessStatusChanges.patientId, patientId))
		.orderBy(desc(fitnessStatusChanges.id));
}
