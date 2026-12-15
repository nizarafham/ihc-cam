import {
	boolean,
	date,
	datetime,
	decimal,
	index,
	int,
	mysqlTable,
	text,
	uniqueIndex,
	varchar
} from 'drizzle-orm/mysql-core';
import { clinics } from './account.ts';
import { user } from './auth.ts';
import { createdAt, documentNumber, foreignId, primaryId, updatedAt, userId } from './columns.ts';
import { patients } from './patient.ts';

// Satu kunjungan ke klinik IHC. company_id dan data pekerjaan adalah snapshot saat kunjungan (BR-026).
export const ihcEncounters = mysqlTable(
	'ihc_encounters',
	{
		id: primaryId(),
		number: documentNumber(),
		patientId: foreignId()
			.notNull()
			.references(() => patients.id),
		clinicId: foreignId()
			.notNull()
			.references(() => clinics.id),
		companyId: varchar({ length: 64 }).notNull(),
		// NIK dan pekerjaan disalin saat datang, karena pasien bisa pindah perusahaan (D-70).
		employeeNumber: varchar({ length: 64 }),
		department: varchar({ length: 255 }),
		jobTitle: varchar({ length: 255 }),
		workLocation: varchar({ length: 255 }),
		status: varchar({ length: 32 }).notNull(),
		isWorkAccident: boolean().notNull().default(false),
		// Terisi sejak dokter mulai memeriksa; NULL berarti kunjungan ditangani perawat saja (D-67).
		doctorId: userId().references(() => user.id),
		checkedInBy: userId()
			.notNull()
			.references(() => user.id),
		checkedInAt: createdAt(),
		outcome: varchar({ length: 32 }),
		closingNote: text(),
		endedBy: userId().references(() => user.id),
		endedAt: datetime({ fsp: 3 }),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('ihc_encounters_company_status_idx').on(table.companyId, table.status),
		index('ihc_encounters_company_checked_in_idx').on(table.companyId, table.checkedInAt),
		index('ihc_encounters_patient_idx').on(table.patientId),
		index('ihc_encounters_clinic_idx').on(table.clinicId),
		index('ihc_encounters_doctor_idx').on(table.doctorId),
		index('ihc_encounters_checked_in_by_idx').on(table.checkedInBy),
		index('ihc_encounters_ended_by_idx').on(table.endedBy),
		index('ihc_encounters_updated_by_idx').on(table.updatedBy)
	]
);

// Append-only: setiap perpindahan status dan ambil alih dokter. Dasar hitung durasi (FR-IHC-032).
export const encounterEvents = mysqlTable(
	'encounter_events',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		fromStatus: varchar({ length: 32 }),
		toStatus: varchar({ length: 32 }).notNull(),
		actorUserId: userId()
			.notNull()
			.references(() => user.id),
		note: text(),
		createdAt: createdAt()
	},
	(table) => [
		index('encounter_events_encounter_idx').on(table.encounterId),
		index('encounter_events_actor_idx').on(table.actorUserId)
	]
);

export const nursingAssessments = mysqlTable(
	'nursing_assessments',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.unique()
			.references(() => ihcEncounters.id),
		triage: varchar({ length: 16 }).notNull(),
		chiefComplaint: text().notNull(),
		history: text(),
		// Salinan alergi pasien saat asesmen disimpan; yang berlaku sekarang ada di patients (D-84).
		allergyStatus: varchar({ length: 32 }).notNull().default('UNKNOWN'),
		allergies: text(),
		routineMedication: text(),
		workRisk: text(),
		systolic: int({ unsigned: true }),
		diastolic: int({ unsigned: true }),
		pulse: int({ unsigned: true }),
		respiratoryRate: int({ unsigned: true }),
		temperature: decimal({ precision: 4, scale: 1 }),
		oxygenSaturation: int({ unsigned: true }),
		weightKg: decimal({ precision: 5, scale: 1 }),
		heightCm: decimal({ precision: 5, scale: 1 }),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId()
			.notNull()
			.references(() => user.id),
		updatedAt: datetime({ fsp: 3 }).notNull()
	},
	(table) => [
		index('nursing_assessments_created_by_idx').on(table.createdBy),
		index('nursing_assessments_updated_by_idx').on(table.updatedBy)
	]
);

export const soapNotes = mysqlTable(
	'soap_notes',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.unique()
			.references(() => ihcEncounters.id),
		subjective: text().notNull(),
		objective: text().notNull(),
		assessment: text().notNull(),
		plan: text().notNull(),
		workRelatedness: varchar({ length: 32 }).notNull(),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId()
			.notNull()
			.references(() => user.id),
		updatedAt: datetime({ fsp: 3 }).notNull()
	},
	(table) => [
		index('soap_notes_created_by_idx').on(table.createdBy),
		index('soap_notes_updated_by_idx').on(table.updatedBy)
	]
);

// Daftar saran untuk form diagnosis. Kode di luar daftar tetap boleh, jadi diagnoses tidak punya FK ke sini.
export const icd10Codes = mysqlTable('icd10_codes', {
	code: varchar({ length: 8 }).primaryKey(),
	name: varchar({ length: 255 }).notNull()
});

export const diagnoses = mysqlTable(
	'diagnoses',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		kind: varchar({ length: 16 }).notNull(),
		icd10Code: varchar({ length: 8 }).notNull(),
		name: varchar({ length: 255 }).notNull()
	},
	(table) => [index('diagnoses_encounter_idx').on(table.encounterId)]
);

// Append-only: perkembangan selama kunjungan (FR-IHC-031) dan addendum setelah selesai (FR-IHC-021).
export const encounterNotes = mysqlTable(
	'encounter_notes',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		kind: varchar({ length: 16 }).notNull(),
		text: text().notNull(),
		reason: varchar({ length: 500 }),
		authorUserId: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('encounter_notes_encounter_idx').on(table.encounterId),
		index('encounter_notes_author_idx').on(table.authorUserId)
	]
);

// Jadwal kontrol (D-62). visit_encounter_id adalah kunjungan baru saat pasien datang kontrol.
export const followUpRecords = mysqlTable(
	'follow_up_records',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		dueOn: date({ mode: 'string' }).notNull(),
		status: varchar({ length: 32 }).notNull(),
		visitEncounterId: foreignId().references(() => ihcEncounters.id),
		closedBy: userId().references(() => user.id),
		closedAt: datetime({ fsp: 3 }),
		closeReason: varchar({ length: 500 })
	},
	(table) => [
		uniqueIndex('follow_up_records_encounter_uq').on(table.encounterId),
		uniqueIndex('follow_up_records_visit_uq').on(table.visitEncounterId),
		index('follow_up_records_status_due_idx').on(table.status, table.dueOn),
		index('follow_up_records_closed_by_idx').on(table.closedBy)
	]
);

// Append-only: riwayat status kelayakan kerja setelah follow-up (BR-015, AC-25, D-65).
export const fitnessStatusChanges = mysqlTable(
	'fitness_status_changes',
	{
		id: primaryId(),
		patientId: foreignId()
			.notNull()
			.references(() => patients.id),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		// ID encounter MCU di medicalcitra yang menjadi status awal; NULL jika status awal dari IHC.
		mcuEncounterId: varchar({ length: 64 }),
		statusBefore: varchar({ length: 32 }).notNull(),
		statusAfter: varchar({ length: 32 }).notNull(),
		reason: text().notNull(),
		decidedBy: userId()
			.notNull()
			.references(() => user.id),
		decidedAt: createdAt()
	},
	(table) => [
		index('fitness_status_changes_patient_idx').on(table.patientId),
		index('fitness_status_changes_encounter_idx').on(table.encounterId),
		index('fitness_status_changes_decided_by_idx').on(table.decidedBy)
	]
);
