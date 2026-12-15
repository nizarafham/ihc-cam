// Server palsu API ringkasan medicalcitra (D-08, D-82). Hanya data dummy.
// Aturan akses meniru kontrak bagian 4 supaya perilaku IHC sama saat diganti ke API asli.
import {
	CONTRACT_ROLE,
	ERROR_CODE,
	HEADER,
	MAX_PER_PAGE,
	MCU_CATEGORY,
	PATH,
	RESUME_TYPE,
	type ContractRole,
	type EmployeeContract,
	type EmployeeListContract,
	type ErrorContract,
	type McuCategory,
	type McuResumeContract,
	type ResumeItemContract
} from './contract.ts';

export const MOCK_BASE_URL = 'http://medicalcitra.mock';
export const MOCK_API_KEY = 'mock-api-key';

// Pasien yang riwayatnya memicu 500, untuk menguji penanganan gangguan.
export const MOCK_REGISTRATION_SERVER_ERROR = '9500';

// Perusahaan tempat MCU dan status rilis hanya dipakai mock untuk menyaring; tidak dikirim (BR-013, D-82).
type MockMcu = {
	date: string;
	companyId: string;
	category: McuCategory | null;
	doctorName: string | null;
	recommendations: string[];
	released: boolean;
};

type MockPatient = Omit<EmployeeContract, 'mcu_terakhir'> & {
	activeCompanyId: string;
	bmi: { score: number; category: string } | null;
	mcus: MockMcu[];
};

// Field di luar kontrak yang tetap dikirim medicalcitra; IHC tidak membacanya.
type MockResumeBody = McuResumeContract & {
	data: {
		no_mcu: string;
		patient: {
			nik: string;
			gender: 'PRIA' | 'WANITA';
			birth_date: string | null;
			age_detail: string;
			department: string | null;
		};
	};
};

const PT_SATU = 'CMP-001';
const PT_DUA = 'CMP-002';
const DOCTOR_SATU = 'dr. Contoh Satu';
const DOCTOR_DUA = 'dr. Contoh Dua';

const PATIENTS: MockPatient[] = [
	{
		registration_id: 4936,
		nama: 'BUDI SANTOSO',
		nik_perusahaan: 'EMP-0012',
		tanggal_lahir: '1990-05-12',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU,
		bmi: { score: 23.88, category: 'Overweight' },
		mcus: [
			mcu('2025-03-10', PT_SATU, MCU_CATEGORY.FIT, DOCTOR_SATU, ['Pertahankan pola hidup sehat']),
			mcu('2026-03-12', PT_SATU, MCU_CATEGORY.FIT_WITH_NOTE, DOCTOR_SATU, [
				'Diet rendah karbohidrat dan lemak',
				'Olah raga teratur, Makan teratur'
			])
		]
	},
	{
		// Pasien tanpa MCU: mcu_terakhir null.
		registration_id: 4937,
		nama: 'SITI RAHAYU',
		nik_perusahaan: 'EMP-0013',
		tanggal_lahir: '1995-11-02',
		jenis_kelamin: 'P',
		bagian: 'Gudang',
		activeCompanyId: PT_SATU,
		bmi: null,
		mcus: []
	},
	{
		// Pindah PT: MCU 2025 di PT DUA, MCU 2026 di PT SATU (KT-02, KT-08).
		registration_id: 4938,
		nama: 'AHMAD FAUZI',
		nik_perusahaan: 'A1',
		tanggal_lahir: '1988-01-20',
		jenis_kelamin: 'L',
		bagian: 'Maintenance',
		activeCompanyId: PT_SATU,
		bmi: { score: 27.4, category: 'Obese I' },
		mcus: [
			mcu('2025-06-01', PT_DUA, MCU_CATEGORY.UNFIT, DOCTOR_DUA, ['Rujuk ke dokter penyakit dalam']),
			mcu('2026-04-02', PT_SATU, MCU_CATEGORY.FIT, DOCTOR_SATU, [
				'Lanjutkan obat darah tinggi rutin'
			])
		]
	},
	{
		// Nama dengan singkatan dan NIK perusahaan pendek. MCU terbaru belum diberi kategori.
		registration_id: 4939,
		nama: 'MOH. LUTHFI',
		nik_perusahaan: '7',
		tanggal_lahir: '1992-08-17',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU,
		bmi: { score: 19.2, category: 'Normal' },
		mcus: [
			mcu('2026-02-20', PT_SATU, MCU_CATEGORY.UNFIT, DOCTOR_SATU, [
				'Terapi zat besi, evaluasi ulang'
			]),
			mcu('2026-11-20', PT_SATU, null, null, ['Cek Hb ulang'])
		]
	},
	{
		// Hanya di PT DUA: untuk PIC PT SATU harus 404 seperti pasien yang tidak ada (KT-03).
		registration_id: 4940,
		nama: 'DEWI LESTARI',
		nik_perusahaan: 'EMP-2001',
		tanggal_lahir: '1993-04-09',
		jenis_kelamin: 'P',
		bagian: 'Administrasi',
		activeCompanyId: PT_DUA,
		bmi: { score: 21.5, category: 'Normal' },
		mcus: [mcu('2026-05-15', PT_DUA, MCU_CATEGORY.FIT, DOCTOR_DUA, [])]
	},
	{
		// MCU 2026 belum dirilis tidak boleh dikembalikan (KT-04, BR-013).
		registration_id: 4941,
		nama: 'RINA WULANDARI',
		nik_perusahaan: 'EMP-0099',
		tanggal_lahir: '1998-12-30',
		jenis_kelamin: 'P',
		bagian: 'Quality Control',
		activeCompanyId: PT_SATU,
		bmi: { score: 20.1, category: 'Normal' },
		mcus: [
			mcu('2024-03-05', PT_SATU, MCU_CATEGORY.FIT, DOCTOR_SATU, []),
			{ ...mcu('2026-06-01', PT_SATU, MCU_CATEGORY.FIT, DOCTOR_SATU, []), released: false }
		]
	},
	{
		registration_id: Number(MOCK_REGISTRATION_SERVER_ERROR),
		nama: 'HENDRA GUNAWAN',
		nik_perusahaan: 'EMP-0500',
		tanggal_lahir: '1985-07-07',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU,
		bmi: null,
		mcus: []
	}
];

const CONTRACT_ROLES: readonly string[] = Object.values(CONTRACT_ROLE);
const MAX_YEARS = 10;

type Acting = { userId: string; role: ContractRole; companyId: string };

// Bentuknya sama dengan fetch supaya client yang sama dipakai di mode mock dan live.
export function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	return Promise.resolve(route(new Request(input, init)));
}

const EMPLOYEES_PATTERN = pathPattern(PATH.employees('{id}'));
const RESUME_PATTERN = pathPattern(PATH.mcuResume('{id}'));

function route(request: Request): Response {
	const url = new URL(request.url);

	if (request.headers.get(HEADER.AUTHORIZATION) !== `Bearer ${MOCK_API_KEY}`) {
		return errorResponse(401, ERROR_CODE.UNAUTHENTICATED, 'Kunci API tidak valid');
	}
	const acting = readActing(request.headers);
	if (!acting) return errorResponse(403, ERROR_CODE.FORBIDDEN, 'Header peminta tidak lengkap');
	if (request.method !== 'GET') return notFound();

	const listMatch = EMPLOYEES_PATTERN.exec(url.pathname);
	if (listMatch?.[1]) {
		return listEmployees(acting, decodeURIComponent(listMatch[1]), url.searchParams);
	}
	const resumeMatch = RESUME_PATTERN.exec(url.pathname);
	if (resumeMatch?.[1]) {
		return mcuResume(acting, decodeURIComponent(resumeMatch[1]), url.searchParams);
	}
	return notFound();
}

function listEmployees(acting: Acting, companyId: string, params: URLSearchParams): Response {
	if (companyId !== acting.companyId) return notFound();

	const page = Number(params.get('halaman') ?? '1');
	const perPage = Number(params.get('per_halaman') ?? '50');
	if (!isPositiveInteger(page) || !isPositiveInteger(perPage) || perPage > MAX_PER_PAGE) {
		return errorResponse(400, ERROR_CODE.INVALID_PARAMETER, 'Parameter tidak valid');
	}

	const search = (params.get('cari') ?? '').trim().toLowerCase();
	const matches = PATIENTS.filter(
		(patient) =>
			patient.activeCompanyId === companyId &&
			(!search ||
				patient.nama.toLowerCase().includes(search) ||
				patient.nik_perusahaan.toLowerCase().includes(search))
	);

	const body: EmployeeListContract = {
		company_id: companyId,
		data: matches.slice((page - 1) * perPage, page * perPage).map((patient) => {
			const [latest] = visibleMcus(patient, (item) => item.companyId === companyId);
			return {
				registration_id: patient.registration_id,
				nama: patient.nama,
				nik_perusahaan: patient.nik_perusahaan,
				tanggal_lahir: patient.tanggal_lahir,
				jenis_kelamin: patient.jenis_kelamin,
				bagian: patient.bagian,
				mcu_terakhir: latest ? { tanggal_mcu: latest.date, kategori: latest.category } : null
			};
		}),
		halaman: page,
		per_halaman: perPage,
		total: matches.length
	};
	return Response.json(body);
}

function mcuResume(acting: Acting, registrationId: string, params: URLSearchParams): Response {
	const patient = PATIENTS.find((item) => String(item.registration_id) === registrationId);
	// Pasien tanpa relasi kerja aktif dengan perusahaan peminta dijawab sama dengan pasien yang tidak ada.
	if (!patient || patient.activeCompanyId !== acting.companyId) return notFound();
	if (registrationId === MOCK_REGISTRATION_SERVER_ERROR) {
		return errorResponse(500, ERROR_CODE.SERVER_ERROR, 'Terjadi kesalahan');
	}
	const years = (params.get('years') ?? '').split(',');
	if (years.length > MAX_YEARS || !years.every((year) => /^\d{4}$/.test(year))) {
		return errorResponse(400, ERROR_CODE.INVALID_PARAMETER, 'Parameter tidak valid');
	}

	// Hanya PIC yang dibatasi ke MCU di perusahaannya sendiri (D-09, D-10, D-39).
	const seesAllCompanies = acting.role !== CONTRACT_ROLE.PIC;
	const mcus = visibleMcus(
		patient,
		(item) => seesAllCompanies || item.companyId === acting.companyId
	);
	const body: MockResumeBody = {
		status: 'success',
		data: {
			registration_id: patient.registration_id,
			no_mcu: String(patient.registration_id % 100),
			patient: {
				nik: patient.nik_perusahaan,
				gender: patient.jenis_kelamin === 'P' ? 'WANITA' : 'PRIA',
				birth_date: patient.tanggal_lahir ?? null,
				age_detail: ageDetail(patient.tanggal_lahir ?? null),
				department: patient.bagian ?? null
			},
			bmi: patient.bmi,
			resumes_by_year: Object.fromEntries(
				years.map((year) => [
					year,
					mcus
						.filter((item) => item.date.startsWith(year))
						.flatMap((item) => resumeItems(patient.registration_id, item))
				])
			)
		}
	};
	return Response.json(body);
}

function readActing(headers: Headers): Acting | null {
	const userId = headers.get(HEADER.ACTING_USER_ID);
	const role = headers.get(HEADER.ACTING_ROLE);
	const companyId = headers.get(HEADER.ACTING_COMPANY_ID);
	const requestId = headers.get(HEADER.REQUEST_ID);
	if (!userId || !companyId || !requestId || !role || !CONTRACT_ROLES.includes(role)) return null;
	return { userId, role: role as ContractRole, companyId };
}

function mcu(
	date: string,
	companyId: string,
	category: McuCategory | null,
	doctorName: string | null,
	recommendations: string[]
): MockMcu {
	return { date, companyId, category, doctorName, recommendations, released: true };
}

// Yang sudah dirilis saja, terbaru di depan.
function visibleMcus(patient: MockPatient, isVisible: (item: MockMcu) => boolean) {
	return patient.mcus
		.filter((item) => item.released && isVisible(item))
		.sort((a, b) => b.date.localeCompare(a.date));
}

// Anjuran diisi lebih dulu, kategori sesudahnya, seperti contoh respons medicalcitra.
// Id dibuat dari registration_id dan tanggal supaya unik dan tetap sama di setiap panggilan.
function resumeItems(registrationId: number, item: MockMcu): ResumeItemContract[] {
	const baseId = Number(`${registrationId}${item.date.replaceAll('-', '')}`) * 100;
	const row = (
		order: number,
		type: string,
		result: string,
		doctorName: string | null
	): ResumeItemContract => ({
		id: baseId + order,
		type,
		result,
		doctor_name: doctorName,
		input_by: null,
		input_at: `${item.date}T10:${String(order).padStart(2, '0')}:00+07:00`,
		examination_date: item.date
	});
	const recommendations = item.recommendations.map((text, index) =>
		row(index, RESUME_TYPE.RECOMMENDATION, text, null)
	);
	if (!item.category) return recommendations;
	return [
		...recommendations,
		row(recommendations.length, RESUME_TYPE.CATEGORY, item.category, item.doctorName)
	];
}

function ageDetail(birthDate: string | null) {
	if (!birthDate) return '-';
	const years = Math.floor((Date.now() - Date.parse(birthDate)) / (365.25 * 86_400_000));
	return `${years} Tahun`;
}

// Pola path dari PATH supaya mock dan client tidak menulis path dua kali.
function pathPattern(template: string) {
	const [before = '', after = ''] = template.split(encodeURIComponent('{id}'));
	return new RegExp(`^${escapeRegExp(before)}([^/]+)${escapeRegExp(after)}$`);
}

function escapeRegExp(text: string) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPositiveInteger(value: number) {
	return Number.isInteger(value) && value >= 1;
}

function notFound() {
	return errorResponse(404, ERROR_CODE.NOT_FOUND, 'Data tidak ditemukan');
}

function errorResponse(status: number, kode: string, pesan: string) {
	const body: ErrorContract = { error: { kode, pesan } };
	return Response.json(body, { status });
}
