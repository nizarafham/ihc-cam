import { ROLE, type Role } from '#lib/features/account/constants.ts';

export const PIC_ROLES: readonly Role[] = [ROLE.PIC];

// Satu baris pencarian karyawan di medicalcitra cukup untuk menemukan satu NIK.
export const EMPLOYEE_SEARCH_LIMIT = 100;

export const AUDIT_ACTION = {
	EMPLOYEE_LIST_VIEWED: 'EMPLOYEE_LIST_VIEWED',
	EMPLOYEE_MCU_VIEWED: 'EMPLOYEE_MCU_VIEWED',
	VISIT_LIST_VIEWED: 'VISIT_LIST_VIEWED',
	REPORT_DOWNLOADED: 'REPORT_DOWNLOADED'
} as const;

export const AUDIT_ENTITY = {
	COMPANY: 'company',
	// Karyawan di medicalcitra; entityId adalah registration_id medicalcitra, bukan id pasien IHC.
	MCU_EMPLOYEE: 'mcu_employee'
} as const;
