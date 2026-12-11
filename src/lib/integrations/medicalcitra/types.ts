import type { ROLE } from '#lib/features/account/constants.ts';

export const WORK_STATUS = {
	FIT: 'FIT',
	FIT_WITH_RECOMMENDATION: 'FIT_WITH_RECOMMENDATION',
	TEMPORARY_UNFIT: 'TEMPORARY_UNFIT'
} as const;

export type WorkStatus = (typeof WORK_STATUS)[keyof typeof WORK_STATUS];

export const SEX = { MALE: 'MALE', FEMALE: 'FEMALE' } as const;

export type Sex = (typeof SEX)[keyof typeof SEX];

// Hanya role ini yang ada di kontrak API ringkasan (D-39).
export type ActingRole = typeof ROLE.DOCTOR | typeof ROLE.NURSE | typeof ROLE.PIC;

export type ActingContext = {
	userId: string;
	role: ActingRole;
	companyId: string;
};

export type CompanyRef = { companyId: string; name: string };

export type McuSummary = {
	encounterId: string;
	mcuDate: string;
	companyAtMcu: CompanyRef;
	workStatus: WorkStatus;
	workStatusAfterFollowUp: WorkStatus | null;
	conclusion: string;
	recommendation: string;
};

export type EmployeeSummary = {
	patientId: string;
	name: string;
	companyEmployeeNumber: string;
	birthDate: string | null;
	sex: Sex | null;
	department: string | null;
	latestMcu: McuSummary | null;
};

export type Page<T> = { items: T[]; page: number; perPage: number; total: number };

// requestId dikembalikan supaya pemanggil bisa mencatatnya di audit dan dicocokkan dengan log medicalcitra.
export type WithRequestId<T> = { data: T; requestId: string };
