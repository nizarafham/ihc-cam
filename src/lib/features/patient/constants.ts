import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { SEX, type Sex } from '#lib/integrations/medicalcitra/types.ts';

export { SEX, type Sex };

export const SEX_LABEL: Record<Sex, string> = {
	MALE: 'Laki-laki',
	FEMALE: 'Perempuan'
};

// Perawat dan Dokter IHC bekerja di klinik dalam scope-nya.
export const CLINICAL_ROLES: readonly Role[] = [ROLE.NURSE, ROLE.DOCTOR];

// Superadmin hanya melihat, dan aksesnya tercatat di audit (AC-36).
export const RECORD_VIEWER_ROLES: readonly Role[] = [...CLINICAL_ROLES, ROLE.SUPERADMIN];

export const PATIENT_SEARCH_LIMIT = 20;

export const AUDIT_ACTION = {
	PATIENT_CREATED: 'PATIENT_CREATED',
	PATIENT_UPDATED: 'PATIENT_UPDATED',
	PATIENT_VIEWED: 'PATIENT_VIEWED',
	MCU_SUMMARY_VIEWED: 'MCU_SUMMARY_VIEWED'
} as const;

export const AUDIT_ENTITY = {
	PATIENT: 'patient'
} as const;
