import { ROLE, type Role } from '#lib/features/account/constants.ts';

// Master pemasok: Farmasi CAM, Superadmin juga bisa (D-55).
export const SUPPLIER_MANAGER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST, ROLE.SUPERADMIN];

// Penerimaan dicatat Farmasi CAM; Purchasing hanya melihat (D-50).
export const RECEIPT_RECORDER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST];
export const RECEIPT_VIEWER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST, ROLE.PURCHASING];

export const RECEIPT_MAX_LINES = 100;

export const AUDIT_ACTION = {
	SUPPLIER_CREATED: 'SUPPLIER_CREATED',
	SUPPLIER_UPDATED: 'SUPPLIER_UPDATED'
} as const;

export const AUDIT_ENTITY = {
	SUPPLIER: 'supplier'
} as const;
