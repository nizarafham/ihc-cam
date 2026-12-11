export const ROLE = {
	SUPERADMIN: 'SUPERADMIN',
	IHC_ADMIN: 'IHC_ADMIN',
	DOCTOR: 'DOCTOR',
	NURSE: 'NURSE',
	CAM_PHARMACIST: 'CAM_PHARMACIST',
	PURCHASING: 'PURCHASING',
	PIC: 'PIC'
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

export const ROLES: readonly Role[] = Object.values(ROLE);

export const ROLE_LABEL: Record<Role, string> = {
	SUPERADMIN: 'Superadmin',
	IHC_ADMIN: 'Admin IHC',
	DOCTOR: 'Dokter IHC',
	NURSE: 'Perawat IHC',
	CAM_PHARMACIST: 'Farmasi CAM',
	PURCHASING: 'Purchasing',
	PIC: 'PIC Perusahaan'
};

export const SCOPE_KIND = {
	COMPANY: 'COMPANY',
	GLOBAL: 'GLOBAL'
} as const;

export type ScopeKind = (typeof SCOPE_KIND)[keyof typeof SCOPE_KIND];

// Role klinik dan PIC di-scope ke perusahaan (D-44). Farmasi CAM melihat semua klinik (D-42).
// Purchasing hanya membaca penerimaan dan pengiriman ke semua klinik (D-50).
export const ROLE_SCOPE_KIND: Record<Role, ScopeKind> = {
	SUPERADMIN: SCOPE_KIND.GLOBAL,
	IHC_ADMIN: SCOPE_KIND.COMPANY,
	DOCTOR: SCOPE_KIND.COMPANY,
	NURSE: SCOPE_KIND.COMPANY,
	CAM_PHARMACIST: SCOPE_KIND.GLOBAL,
	PURCHASING: SCOPE_KIND.GLOBAL,
	PIC: SCOPE_KIND.COMPANY
};

// Role yang boleh diberikan oleh pemegang role tertentu (D-46).
// Admin IHC hanya untuk perusahaan dalam scope-nya; dicek di service.
export const GRANTABLE_ROLES: Record<Role, readonly Role[]> = {
	SUPERADMIN: ROLES,
	IHC_ADMIN: [ROLE.NURSE, ROLE.DOCTOR, ROLE.PIC],
	DOCTOR: [],
	NURSE: [],
	CAM_PHARMACIST: [],
	PURCHASING: [],
	PIC: []
};

export const ROLES_MANAGING_USERS: readonly Role[] = [ROLE.SUPERADMIN, ROLE.IHC_ADMIN];

export const AUDIT_ACTION = {
	USER_CREATED: 'USER_CREATED',
	USER_DEACTIVATED: 'USER_DEACTIVATED',
	USER_REACTIVATED: 'USER_REACTIVATED',
	ACCESS_GRANTED: 'ACCESS_GRANTED',
	ACCESS_REVOKED: 'ACCESS_REVOKED',
	CLINIC_CREATED: 'CLINIC_CREATED',
	CLINIC_UPDATED: 'CLINIC_UPDATED'
} as const;

export const AUDIT_ENTITY = {
	USER: 'user',
	CLINIC: 'clinic'
} as const;
