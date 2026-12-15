// Bentuk JSON kontrak `docs/kontrak-api/ringkasan-ihc.md` (DRAFT, D-45, D-82) dan pemetaannya ke tipe
// internal. Pemetaan hanya menyalin field whitelist, jadi field tambahan dari server tidak pernah
// sampai ke browser (AC-IHC-03).
import { z } from 'zod';
import { ROLE } from '#lib/features/account/constants.ts';
import {
	SEX,
	WORK_STATUS,
	type ActingRole,
	type EmployeeSummary,
	type McuHistory,
	type McuSummary,
	type Page,
	type WorkStatus
} from './types.ts';

export const PATH = {
	employees: (companyId: string) =>
		`/api/ihc/v1/perusahaan/${encodeURIComponent(companyId)}/pasien`,
	mcuResume: (registrationId: string) =>
		`/api/v1/mcu/registrations/${encodeURIComponent(registrationId)}/resume`
} as const;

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

// Nilai KATEGORI di medicalcitra dan status kerja IHC yang setara (D-82).
export const MCU_CATEGORY = {
	FIT: 'FIT',
	FIT_WITH_NOTE: 'FIT WITH NOTE',
	UNFIT: 'UNFIT'
} as const;

export type McuCategory = (typeof MCU_CATEGORY)[keyof typeof MCU_CATEGORY];

const WORK_STATUS_OF: Record<McuCategory, WorkStatus> = {
	[MCU_CATEGORY.FIT]: WORK_STATUS.FIT,
	[MCU_CATEGORY.FIT_WITH_NOTE]: WORK_STATUS.FIT_WITH_RECOMMENDATION,
	[MCU_CATEGORY.UNFIT]: WORK_STATUS.TEMPORARY_UNFIT
};

const MCU_CATEGORIES: readonly string[] = Object.values(MCU_CATEGORY);

// Jenis baris resume. Jenis lain boleh dikirim server dan diabaikan IHC.
export const RESUME_TYPE = { RECOMMENDATION: 'ANJURAN', CATEGORY: 'KATEGORI' } as const;

const mcuCategoryContract = z.enum([
	MCU_CATEGORY.FIT,
	MCU_CATEGORY.FIT_WITH_NOTE,
	MCU_CATEGORY.UNFIT
]);

const employeeContract = z.object({
	registration_id: z.number().int().positive(),
	nama: z.string(),
	nik_perusahaan: z.string(),
	tanggal_lahir: z.iso.date().nullish(),
	jenis_kelamin: z.enum(['L', 'P']).nullish(),
	bagian: z.string().nullish(),
	// MCU terakhir di perusahaan peminta. Kategori null selama dokter MCU belum mengisinya.
	mcu_terakhir: z
		.object({ tanggal_mcu: z.iso.date(), kategori: mcuCategoryContract.nullable() })
		.nullable()
});

export const employeeListContract = z.object({
	company_id: z.string(),
	data: z.array(employeeContract),
	halaman: z.number().int(),
	per_halaman: z.number().int(),
	total: z.number().int()
});

// Kategori yang tidak dikenal dianggap respons di luar kontrak, bukan diam-diam dikosongkan.
const resumeItemContract = z
	.object({
		id: z.number().int(),
		type: z.string(),
		result: z.string(),
		doctor_name: z.string().nullable(),
		input_by: z.string().nullable(),
		input_at: z.iso.datetime({ offset: true }),
		examination_date: z.iso.date()
	})
	.refine((item) => item.type !== RESUME_TYPE.CATEGORY || MCU_CATEGORIES.includes(item.result), {
		path: ['result'],
		message: 'Kategori MCU tidak dikenal'
	});

// no_mcu dan data pasien tidak dibaca: identitas pasien sudah ada di IHC (D-59).
export const mcuResumeContract = z.object({
	status: z.literal('success'),
	data: z.object({
		registration_id: z.number().int().positive(),
		bmi: z.object({ score: z.number(), category: z.string() }).nullish(),
		resumes_by_year: z.record(z.string(), z.array(resumeItemContract))
	})
});

export const errorContract = z.object({
	error: z.object({ kode: z.string(), pesan: z.string() })
});

export type EmployeeContract = z.input<typeof employeeContract>;
export type EmployeeListContract = z.input<typeof employeeListContract>;
export type ResumeItemContract = z.input<typeof resumeItemContract>;
export type McuResumeContract = z.input<typeof mcuResumeContract>;
export type ErrorContract = z.input<typeof errorContract>;

export function toEmployeePage(
	value: z.output<typeof employeeListContract>
): Page<EmployeeSummary> {
	return {
		items: value.data.map((employee) => ({
			registrationId: String(employee.registration_id),
			name: employee.nama,
			companyEmployeeNumber: employee.nik_perusahaan,
			birthDate: employee.tanggal_lahir ?? null,
			sex: toSex(employee.jenis_kelamin),
			department: employee.bagian ?? null,
			latestMcu: employee.mcu_terakhir
				? {
						mcuDate: employee.mcu_terakhir.tanggal_mcu,
						workStatus: toWorkStatus(employee.mcu_terakhir.kategori)
					}
				: null
		})),
		page: value.halaman,
		perPage: value.per_halaman,
		total: value.total
	};
}

// Baris resume dikelompokkan per tanggal pemeriksaan, terbaru di depan. Anjuran urut id.
export function toMcuHistory({ data }: z.output<typeof mcuResumeContract>): McuHistory {
	const items = Object.values(data.resumes_by_year).flat();
	const dates = [...new Set(items.map((item) => item.examination_date))].sort().reverse();
	const summaries = dates.map((date): McuSummary => {
		const ofDate = items
			.filter((item) => item.examination_date === date)
			.sort((a, b) => a.id - b.id);
		const category = ofDate.findLast((item) => item.type === RESUME_TYPE.CATEGORY);
		return {
			encounterId: `${data.registration_id}-${date}`,
			mcuDate: date,
			workStatus: toWorkStatus(category ? (category.result as McuCategory) : null),
			doctorName: category?.doctor_name ?? null,
			recommendations: ofDate
				.filter((item) => item.type === RESUME_TYPE.RECOMMENDATION)
				.map((item) => item.result)
		};
	});
	return {
		bmi: data.bmi ? { score: data.bmi.score, category: data.bmi.category } : null,
		summaries
	};
}

function toWorkStatus(category: McuCategory | null): WorkStatus | null {
	return category ? WORK_STATUS_OF[category] : null;
}

function toSex(value: 'L' | 'P' | null | undefined) {
	if (value === 'L') return SEX.MALE;
	if (value === 'P') return SEX.FEMALE;
	return null;
}
