import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { SEX, type Sex } from '#lib/integrations/medicalcitra/types.ts';

export { SEX, type Sex };

export const SEX_LABEL: Record<Sex, string> = {
	MALE: 'Laki-laki',
	FEMALE: 'Perempuan'
};

// Dicatat di pasien, bukan di kunjungan (D-84). "Belum ditanyakan" berbeda dari "tidak ada alergi".
export const ALLERGY_STATUS = {
	UNKNOWN: 'UNKNOWN',
	NONE: 'NONE',
	KNOWN: 'KNOWN'
} as const;

export type AllergyStatus = (typeof ALLERGY_STATUS)[keyof typeof ALLERGY_STATUS];

export const ALLERGY_STATUS_LABEL: Record<AllergyStatus, string> = {
	UNKNOWN: 'Belum ditanyakan',
	NONE: 'Tidak ada alergi',
	KNOWN: 'Ada alergi'
};

// Dokter dan perawat bekerja di klinik dalam scope-nya, dengan satu role (D-69).
export const CLINICAL_ROLES: readonly Role[] = [ROLE.CLINIC_STAFF];

// Superadmin hanya melihat, dan aksesnya tercatat di audit (AC-36).
export const RECORD_VIEWER_ROLES: readonly Role[] = [...CLINICAL_ROLES, ROLE.SUPERADMIN];

export const PATIENT_SEARCH_LIMIT = 20;

export const AUDIT_ACTION = {
	PATIENT_CREATED: 'PATIENT_CREATED',
	PATIENT_UPDATED: 'PATIENT_UPDATED',
	PATIENT_TRANSFERRED: 'PATIENT_TRANSFERRED',
	PATIENT_ALLERGY_UPDATED: 'PATIENT_ALLERGY_UPDATED',
	PATIENT_VIEWED: 'PATIENT_VIEWED',
	MCU_SUMMARY_VIEWED: 'MCU_SUMMARY_VIEWED'
} as const;

export const AUDIT_ENTITY = {
	PATIENT: 'patient'
} as const;
