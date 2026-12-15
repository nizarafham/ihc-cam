import type { ROLE } from '#lib/features/account/constants.ts';

export const WORK_STATUS = {
	FIT: 'FIT',
	FIT_WITH_RECOMMENDATION: 'FIT_WITH_RECOMMENDATION',
	TEMPORARY_UNFIT: 'TEMPORARY_UNFIT'
} as const;

export type WorkStatus = (typeof WORK_STATUS)[keyof typeof WORK_STATUS];

export const SEX = { MALE: 'MALE', FEMALE: 'FEMALE' } as const;

export type Sex = (typeof SEX)[keyof typeof SEX];

// Hanya role ini yang boleh memakai API ringkasan.
export type ActingRole = typeof ROLE.CLINIC_STAFF | typeof ROLE.PIC;

export type ActingContext = {
	userId: string;
	role: ActingRole;
	companyId: string;
};

// Satu MCU = satu tanggal pemeriksaan. medicalcitra sudah menyaring MCU yang boleh dilihat peminta,
// jadi perusahaan tempat MCU tidak dikirim (D-82).
export type McuSummary = {
	// registration_id dan tanggal pemeriksaan; disimpan sebagai acuan perubahan status (D-65).
	encounterId: string;
	mcuDate: string;
	// Null selama dokter MCU belum mengisi kategori.
	workStatus: WorkStatus | null;
	doctorName: string | null;
	recommendations: string[];
};

export type Bmi = { score: number; category: string };

// BMI hanya untuk Dokter/Perawat IHC, tidak diteruskan ke PIC (D-82).
export type McuHistory = { bmi: Bmi | null; summaries: McuSummary[] };

export type LatestMcu = { mcuDate: string; workStatus: WorkStatus | null };

export type EmployeeSummary = {
	// registration_id medicalcitra: satu per pasien, dipakai untuk mengambil ringkasan MCU.
	registrationId: string;
	name: string;
	companyEmployeeNumber: string;
	birthDate: string | null;
	sex: Sex | null;
	department: string | null;
	latestMcu: LatestMcu | null;
};

export type Page<T> = { items: T[]; page: number; perPage: number; total: number };

// requestId dikembalikan supaya pemanggil bisa mencatatnya di audit dan dicocokkan dengan log medicalcitra.
export type WithRequestId<T> = { data: T; requestId: string };
