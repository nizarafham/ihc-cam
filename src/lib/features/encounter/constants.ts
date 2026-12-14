import { ROLE, type Role } from '#lib/features/account/constants.ts';

export const ENCOUNTER_STATUS = {
	IN_NURSING: 'IN_NURSING',
	WAITING_DOCTOR: 'WAITING_DOCTOR',
	WITH_DOCTOR: 'WITH_DOCTOR',
	OBSERVATION: 'OBSERVATION',
	FINISHED: 'FINISHED',
	CANCELLED: 'CANCELLED'
} as const;

export type EncounterStatus = (typeof ENCOUNTER_STATUS)[keyof typeof ENCOUNTER_STATUS];

export const ENCOUNTER_STATUS_LABEL: Record<EncounterStatus, string> = {
	IN_NURSING: 'Ditangani perawat',
	WAITING_DOCTOR: 'Menunggu dokter',
	WITH_DOCTOR: 'Diperiksa dokter',
	OBSERVATION: 'Observasi',
	FINISHED: 'Selesai',
	CANCELLED: 'Batal'
};

// Satu-satunya peta transisi kunjungan (aturan domain 5).
// Syarat tambahan (role, akun pemeriksa, isi yang wajib) ada di permissions.ts dan status.server.ts.
export const ENCOUNTER_TRANSITIONS: Record<EncounterStatus, readonly EncounterStatus[]> = {
	IN_NURSING: [
		ENCOUNTER_STATUS.WAITING_DOCTOR,
		// Darurat: dokter boleh langsung memeriksa tanpa asesmen (D-64).
		ENCOUNTER_STATUS.WITH_DOCTOR,
		// Tanpa dokter (D-67).
		ENCOUNTER_STATUS.FINISHED,
		ENCOUNTER_STATUS.CANCELLED
	],
	WAITING_DOCTOR: [
		// Ditarik kembali, misalnya dokter tidak ada (D-60).
		ENCOUNTER_STATUS.IN_NURSING,
		ENCOUNTER_STATUS.WITH_DOCTOR,
		ENCOUNTER_STATUS.CANCELLED
	],
	WITH_DOCTOR: [
		ENCOUNTER_STATUS.IN_NURSING,
		// Akun lain mengambil alih dalam kunjungan yang sama (FR-IHC-033).
		ENCOUNTER_STATUS.WITH_DOCTOR,
		ENCOUNTER_STATUS.OBSERVATION,
		ENCOUNTER_STATUS.FINISHED
	],
	OBSERVATION: [ENCOUNTER_STATUS.WITH_DOCTOR],
	FINISHED: [],
	CANCELLED: []
};

export function canTransition(from: EncounterStatus, to: EncounterStatus): boolean {
	return ENCOUNTER_TRANSITIONS[from].includes(to);
}

export const ACTIVE_STATUSES: readonly EncounterStatus[] = [
	ENCOUNTER_STATUS.IN_NURSING,
	ENCOUNTER_STATUS.WAITING_DOCTOR,
	ENCOUNTER_STATUS.WITH_DOCTOR,
	ENCOUNTER_STATUS.OBSERVATION
];

export const ENDED_STATUSES: readonly EncounterStatus[] = [
	ENCOUNTER_STATUS.FINISHED,
	ENCOUNTER_STATUS.CANCELLED
];

// Observasi dan batal bukan hasil akhir; keduanya status kunjungan (D-61).
export const OUTCOME = {
	DISCHARGED: 'DISCHARGED',
	REFERRED: 'REFERRED',
	CONTROL: 'CONTROL'
} as const;

export type Outcome = (typeof OUTCOME)[keyof typeof OUTCOME];

export const OUTCOME_LABEL: Record<Outcome, string> = {
	DISCHARGED: 'Pulang',
	REFERRED: 'Rujuk',
	CONTROL: 'Kontrol'
};

export const TRIAGE = { GREEN: 'GREEN', YELLOW: 'YELLOW', RED: 'RED' } as const;

export type Triage = (typeof TRIAGE)[keyof typeof TRIAGE];

export const TRIAGE_LABEL: Record<Triage, string> = {
	GREEN: 'Hijau (tidak gawat)',
	YELLOW: 'Kuning (segera)',
	RED: 'Merah (gawat)'
};

// Pilihan filter antrean untuk kunjungan yang belum diases, jadi belum punya triase.
export const TRIAGE_FILTER_NONE = 'BELUM';
export type TriageFilter = Triage | typeof TRIAGE_FILTER_NONE;

export const NOTE_KIND = { PROGRESS: 'PROGRESS', ADDENDUM: 'ADDENDUM' } as const;

export type NoteKind = (typeof NOTE_KIND)[keyof typeof NOTE_KIND];

export const NOTE_KIND_LABEL: Record<NoteKind, string> = {
	PROGRESS: 'Perkembangan',
	ADDENDUM: 'Addendum'
};

export const DIAGNOSIS_KIND = { PRIMARY: 'PRIMARY', SECONDARY: 'SECONDARY' } as const;

export type DiagnosisKind = (typeof DIAGNOSIS_KIND)[keyof typeof DIAGNOSIS_KIND];

export const DIAGNOSIS_KIND_LABEL: Record<DiagnosisKind, string> = {
	PRIMARY: 'Utama',
	SECONDARY: 'Sekunder'
};

export const WORK_RELATEDNESS = {
	UNDETERMINED: 'UNDETERMINED',
	RELATED: 'RELATED',
	NOT_RELATED: 'NOT_RELATED'
} as const;

export type WorkRelatedness = (typeof WORK_RELATEDNESS)[keyof typeof WORK_RELATEDNESS];

export const WORK_RELATEDNESS_LABEL: Record<WorkRelatedness, string> = {
	UNDETERMINED: 'Belum ditentukan',
	RELATED: 'Terkait pekerjaan',
	NOT_RELATED: 'Tidak terkait pekerjaan'
};

export const FOLLOW_UP_STATUS = {
	SCHEDULED: 'SCHEDULED',
	DONE: 'DONE',
	CANCELLED: 'CANCELLED'
} as const;

export type FollowUpStatus = (typeof FOLLOW_UP_STATUS)[keyof typeof FOLLOW_UP_STATUS];

export const FOLLOW_UP_STATUS_LABEL: Record<FollowUpStatus, string> = {
	SCHEDULED: 'Terjadwal',
	DONE: 'Sudah datang',
	CANCELLED: 'Dibatalkan'
};

// Satu-satunya peta transisi jadwal kontrol.
export const FOLLOW_UP_TRANSITIONS: Record<FollowUpStatus, readonly FollowUpStatus[]> = {
	SCHEDULED: [FOLLOW_UP_STATUS.DONE, FOLLOW_UP_STATUS.CANCELLED],
	DONE: [],
	CANCELLED: []
};

export const AUDIT_ACTION = {
	ENCOUNTER_STARTED: 'ENCOUNTER_STARTED',
	ENCOUNTER_VIEWED: 'ENCOUNTER_VIEWED',
	ENCOUNTER_STATUS_CHANGED: 'ENCOUNTER_STATUS_CHANGED',
	ENCOUNTER_WORK_ACCIDENT_SET: 'ENCOUNTER_WORK_ACCIDENT_SET',
	ASSESSMENT_SAVED: 'ASSESSMENT_SAVED',
	SOAP_SAVED: 'SOAP_SAVED',
	NOTE_ADDED: 'NOTE_ADDED',
	FOLLOW_UP_CANCELLED: 'FOLLOW_UP_CANCELLED',
	FITNESS_STATUS_CHANGED: 'FITNESS_STATUS_CHANGED'
} as const;

export const AUDIT_ENTITY = {
	ENCOUNTER: 'ihc_encounter',
	FOLLOW_UP: 'follow_up'
} as const;

// Beranda klinik untuk dokter, perawat, dan Admin IHC: hanya jumlah, tanpa data pasien (D-76).
export const CLINIC_DASHBOARD_ROLES: readonly Role[] = [ROLE.CLINIC_STAFF, ROLE.IHC_ADMIN];
