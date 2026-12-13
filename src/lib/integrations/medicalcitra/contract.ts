// Bentuk JSON kontrak `docs/kontrak-api/ringkasan-ihc.md` (DRAFT, D-45) dan pemetaannya ke tipe internal.
// Pemetaan hanya menyalin field whitelist, jadi field tambahan dari server tidak pernah sampai ke browser (AC-IHC-03).
import { z } from 'zod';
import { ROLE } from '#lib/features/account/constants.ts';
import {
	SEX,
	WORK_STATUS,
	type ActingRole,
	type EmployeeSummary,
	type McuSummary,
	type Page
} from './types.ts';

export const API_PREFIX = '/api/ihc/v1';

export const HEADER = {
	AUTHORIZATION: 'Authorization',
	ACTING_USER_ID: 'X-Acting-User-Id',
	ACTING_ROLE: 'X-Acting-Role',
	ACTING_COMPANY_ID: 'X-Acting-Company-Id',
	REQUEST_ID: 'X-Request-Id'
} as const;

export const CONTRACT_ROLE = {
	PIC: 'PIC',
	PERAWAT_IHC: 'PERAWAT_IHC',
	DOKTER_IHC: 'DOKTER_IHC'
} as const;

export type ContractRole = (typeof CONTRACT_ROLE)[keyof typeof CONTRACT_ROLE];

export const CONTRACT_ROLE_OF: Record<ActingRole, ContractRole> = {
	[ROLE.PIC]: CONTRACT_ROLE.PIC,
	// Dokter dan perawat memakai role yang sama, dan keduanya melihat MCU dari PT sebelumnya (D-10, D-69).
	[ROLE.CLINIC_STAFF]: CONTRACT_ROLE.DOKTER_IHC
};

export const MAX_PER_PAGE = 100;

export const ERROR_CODE = {
	INVALID_PARAMETER: 'PARAMETER_TIDAK_VALID',
	UNAUTHENTICATED: 'TIDAK_TEROTENTIKASI',
	FORBIDDEN: 'AKSES_DITOLAK',
	NOT_FOUND: 'TIDAK_DITEMUKAN',
	TOO_MANY_REQUESTS: 'TERLALU_BANYAK_PERMINTAAN',
	SERVER_ERROR: 'KESALAHAN_SERVER'
} as const;

const workStatusContract = z.enum([
	WORK_STATUS.FIT,
	WORK_STATUS.FIT_WITH_RECOMMENDATION,
	WORK_STATUS.TEMPORARY_UNFIT
]);

const companyRefContract = z.object({ company_id: z.string(), nama: z.string() });

const mcuSummaryContract = z.object({
	encounter_id: z.string(),
	tanggal_mcu: z.iso.date(),
	perusahaan_saat_mcu: companyRefContract,
	status_kerja: workStatusContract,
	// Field usulan tambahan yang belum disetujui boleh tidak dikirim.
	status_kerja_setelah_follow_up: workStatusContract.nullish(),
	kesimpulan: z.string(),
	saran: z.string()
});

const employeeContract = z.object({
	patient_id: z.string(),
	nama: z.string(),
	nik_perusahaan: z.string(),
	tanggal_lahir: z.iso.date().nullish(),
	jenis_kelamin: z.enum(['L', 'P']).nullish(),
	bagian: z.string().nullish(),
	mcu_terakhir: mcuSummaryContract.nullable()
});

export const employeeListContract = z.object({
	company_id: z.string(),
	data: z.array(employeeContract),
	halaman: z.number().int(),
	per_halaman: z.number().int(),
	total: z.number().int()
});

export const mcuHistoryContract = z.object({
	patient_id: z.string(),
	riwayat: z.array(mcuSummaryContract)
});

export const errorContract = z.object({
	error: z.object({ kode: z.string(), pesan: z.string() })
});

export type McuSummaryContract = z.input<typeof mcuSummaryContract>;
export type EmployeeContract = z.input<typeof employeeContract>;
export type EmployeeListContract = z.input<typeof employeeListContract>;
export type McuHistoryContract = z.input<typeof mcuHistoryContract>;
export type ErrorContract = z.input<typeof errorContract>;

export function toMcuSummary(value: z.output<typeof mcuSummaryContract>): McuSummary {
	return {
		encounterId: value.encounter_id,
		mcuDate: value.tanggal_mcu,
		companyAtMcu: {
			companyId: value.perusahaan_saat_mcu.company_id,
			name: value.perusahaan_saat_mcu.nama
		},
		workStatus: value.status_kerja,
		workStatusAfterFollowUp: value.status_kerja_setelah_follow_up ?? null,
		conclusion: value.kesimpulan,
		recommendation: value.saran
	};
}

export function toEmployeePage(
	value: z.output<typeof employeeListContract>
): Page<EmployeeSummary> {
	return {
		items: value.data.map((employee) => ({
			patientId: employee.patient_id,
			name: employee.nama,
			companyEmployeeNumber: employee.nik_perusahaan,
			birthDate: employee.tanggal_lahir ?? null,
			sex: toSex(employee.jenis_kelamin),
			department: employee.bagian ?? null,
			latestMcu: employee.mcu_terakhir ? toMcuSummary(employee.mcu_terakhir) : null
		})),
		page: value.halaman,
		perPage: value.per_halaman,
		total: value.total
	};
}

export function toMcuHistory(value: z.output<typeof mcuHistoryContract>): McuSummary[] {
	return value.riwayat.map(toMcuSummary);
}

function toSex(value: 'L' | 'P' | null | undefined) {
	if (value === 'L') return SEX.MALE;
	if (value === 'P') return SEX.FEMALE;
	return null;
}
