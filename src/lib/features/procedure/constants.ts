import { ROLE, type Role } from '#lib/features/account/constants.ts';

// Farmasi CAM dan Admin IHC mengelola tindakan dan harganya; Superadmin juga bisa (D-73).
// Admin IHC hanya mengatur harga perusahaan dalam scope-nya.
export const PROCEDURE_MANAGER_ROLES: readonly Role[] = [
	ROLE.CAM_PHARMACIST,
	ROLE.IHC_ADMIN,
	ROLE.SUPERADMIN
];

export const AUDIT_ACTION = {
	PROCEDURE_CREATED: 'PROCEDURE_CREATED',
	PROCEDURE_UPDATED: 'PROCEDURE_UPDATED',
	PROCEDURE_PRICE_SET: 'PROCEDURE_PRICE_SET',
	PROCEDURE_PERFORMED: 'PROCEDURE_PERFORMED',
	PROCEDURE_CANCELLED: 'PROCEDURE_CANCELLED'
} as const;

export const AUDIT_ENTITY = {
	PROCEDURE: 'procedure',
	ENCOUNTER_PROCEDURE: 'encounter_procedure'
} as const;
