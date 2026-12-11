// Server palsu API ringkasan medicalcitra (D-08). Hanya data dummy.
// Aturan akses meniru kontrak bagian 4 supaya perilaku IHC sama saat diganti ke API asli.
import {
	API_PREFIX,
	CONTRACT_ROLE,
	ERROR_CODE,
	HEADER,
	MAX_PER_PAGE,
	type ContractRole,
	type EmployeeContract,
	type EmployeeListContract,
	type ErrorContract,
	type McuHistoryContract,
	type McuSummaryContract
} from './contract.ts';

export const MOCK_BASE_URL = 'http://medicalcitra.mock';
export const MOCK_API_KEY = 'mock-api-key';

// Pasien yang riwayatnya memicu 500, untuk menguji penanganan gangguan.
export const MOCK_PATIENT_SERVER_ERROR = 'PAT-ERR-500';

type MockEncounter = McuSummaryContract & { released: boolean };

type MockPatient = Omit<EmployeeContract, 'mcu_terakhir'> & {
	activeCompanyId: string;
	encounters: MockEncounter[];
};

const PT_SATU = { company_id: 'CMP-001', nama: 'PT CONTOH SATU' };
const PT_DUA = { company_id: 'CMP-002', nama: 'PT CONTOH DUA' };

const PATIENTS: MockPatient[] = [
	{
		patient_id: 'PAT-000101',
		nama: 'BUDI SANTOSO',
		nik_perusahaan: 'EMP-0012',
		tanggal_lahir: '1990-05-12',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU.company_id,
		encounters: [
			encounter(
				'ENC-2025-0101',
				'2025-03-10',
				PT_SATU,
				'FIT',
				'Dalam batas normal',
				'Pertahankan pola hidup sehat'
			),
			encounter(
				'ENC-2026-0456',
				'2026-03-12',
				PT_SATU,
				'FIT_WITH_RECOMMENDATION',
				'Kolesterol sedikit tinggi',
				'Kontrol diet, cek ulang 3 bulan'
			)
		]
	},
	{
		// Pasien tanpa MCU: mcu_terakhir null.
		patient_id: 'PAT-000102',
		nama: 'SITI RAHAYU',
		nik_perusahaan: 'EMP-0013',
		tanggal_lahir: '1995-11-02',
		jenis_kelamin: 'P',
		bagian: 'Gudang',
		activeCompanyId: PT_SATU.company_id,
		encounters: []
	},
	{
		// Pindah PT: MCU 2025 di PT DUA, MCU 2026 di PT SATU (KT-02, KT-08).
		patient_id: 'PAT-000103',
		nama: 'AHMAD FAUZI',
		nik_perusahaan: 'A1',
		tanggal_lahir: '1988-01-20',
		jenis_kelamin: 'L',
		bagian: 'Maintenance',
		activeCompanyId: PT_SATU.company_id,
		encounters: [
			encounter(
				'ENC-2025-0777',
				'2025-06-01',
				PT_DUA,
				'TEMPORARY_UNFIT',
				'Hipertensi tidak terkontrol',
				'Rujuk ke dokter penyakit dalam'
			),
			encounter(
				'ENC-2026-0500',
				'2026-04-02',
				PT_SATU,
				'FIT',
				'Tekanan darah terkontrol',
				'Lanjutkan obat rutin'
			)
		]
	},
	{
		// Nama dengan singkatan dan NIK perusahaan pendek.
		patient_id: 'PAT-000104',
		nama: 'MOH. LUTHFI',
		nik_perusahaan: '7',
		tanggal_lahir: '1992-08-17',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU.company_id,
		encounters: [
			{
				...encounter(
					'ENC-2026-0601',
					'2026-02-20',
					PT_SATU,
					'TEMPORARY_UNFIT',
					'Anemia ringan',
					'Terapi zat besi, evaluasi ulang'
				),
				status_kerja_setelah_follow_up: 'FIT'
			}
		]
	},
	{
		// Hanya di PT DUA: untuk PIC PT SATU harus 404 seperti pasien yang tidak ada (KT-03).
		patient_id: 'PAT-000105',
		nama: 'DEWI LESTARI',
		nik_perusahaan: 'EMP-2001',
		tanggal_lahir: '1993-04-09',
		jenis_kelamin: 'P',
		bagian: 'Administrasi',
		activeCompanyId: PT_DUA.company_id,
		encounters: [
			encounter('ENC-2026-0900', '2026-05-15', PT_DUA, 'FIT', 'Dalam batas normal', 'Tidak ada')
		]
	},
	{
		// Encounter 2026 belum dirilis tidak boleh dikembalikan (KT-04, BR-013).
		patient_id: 'PAT-000106',
		nama: 'RINA WULANDARI',
		nik_perusahaan: 'EMP-0099',
		tanggal_lahir: '1998-12-30',
		jenis_kelamin: 'P',
		bagian: 'Quality Control',
		activeCompanyId: PT_SATU.company_id,
		encounters: [
			encounter('ENC-2024-0300', '2024-03-05', PT_SATU, 'FIT', 'Dalam batas normal', 'Tidak ada'),
			{
				...encounter('ENC-2026-0950', '2026-06-01', PT_SATU, 'FIT', 'Belum final', 'Belum final'),
				released: false
			}
		]
	},
	{
		patient_id: MOCK_PATIENT_SERVER_ERROR,
		nama: 'PASIEN GANGGUAN SERVER',
		nik_perusahaan: 'EMP-0500',
		tanggal_lahir: '1985-07-07',
		jenis_kelamin: 'L',
		bagian: 'Produksi',
		activeCompanyId: PT_SATU.company_id,
		encounters: []
	}
];

const CONTRACT_ROLES: readonly string[] = Object.values(CONTRACT_ROLE);

type Acting = { userId: string; role: ContractRole; companyId: string };

// Bentuknya sama dengan fetch supaya client yang sama dipakai di mode mock dan live.
export function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	return Promise.resolve(route(new Request(input, init)));
}

function route(request: Request): Response {
	const url = new URL(request.url);

	if (request.headers.get(HEADER.AUTHORIZATION) !== `Bearer ${MOCK_API_KEY}`) {
		return errorResponse(401, ERROR_CODE.UNAUTHENTICATED, 'Kunci API tidak valid');
	}
	const acting = readActing(request.headers);
	if (!acting) return errorResponse(403, ERROR_CODE.FORBIDDEN, 'Header peminta tidak lengkap');
	if (request.method !== 'GET' || !url.pathname.startsWith(API_PREFIX)) return notFound();

	const path = url.pathname.slice(API_PREFIX.length);
	const listMatch = path.match(/^\/perusahaan\/([^/]+)\/pasien$/);
	if (listMatch?.[1])
		return listEmployees(acting, decodeURIComponent(listMatch[1]), url.searchParams);
	const historyMatch = path.match(/^\/pasien\/([^/]+)\/ringkasan-mcu$/);
	if (historyMatch?.[1]) return mcuHistory(acting, decodeURIComponent(historyMatch[1]));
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
		data: matches.slice((page - 1) * perPage, page * perPage).map((patient) => ({
			patient_id: patient.patient_id,
			nama: patient.nama,
			nik_perusahaan: patient.nik_perusahaan,
			tanggal_lahir: patient.tanggal_lahir,
			jenis_kelamin: patient.jenis_kelamin,
			bagian: patient.bagian,
			mcu_terakhir: latest(
				releasedEncounters(patient).filter((item) => isAtCompany(item, companyId))
			)
		})),
		halaman: page,
		per_halaman: perPage,
		total: matches.length
	};
	return Response.json(body);
}

function mcuHistory(acting: Acting, patientId: string): Response {
	const patient = PATIENTS.find((item) => item.patient_id === patientId);
	// Pasien tanpa relasi kerja aktif dengan perusahaan peminta dijawab sama dengan pasien yang tidak ada.
	if (!patient || patient.activeCompanyId !== acting.companyId) return notFound();
	if (patient.patient_id === MOCK_PATIENT_SERVER_ERROR) {
		return errorResponse(500, ERROR_CODE.SERVER_ERROR, 'Terjadi kesalahan');
	}

	// PERAWAT_IHC disamakan dengan PIC selama D-10 masih PROPOSED. DOKTER_IHC melihat semua PT (D-39).
	const seesAllCompanies = acting.role === CONTRACT_ROLE.DOKTER_IHC;
	const riwayat = releasedEncounters(patient)
		.filter((item) => seesAllCompanies || isAtCompany(item, acting.companyId))
		.sort((a, b) => b.tanggal_mcu.localeCompare(a.tanggal_mcu))
		.map(toContract);

	const body: McuHistoryContract = { patient_id: patient.patient_id, riwayat };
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

function encounter(
	encounterId: string,
	date: string,
	company: { company_id: string; nama: string },
	status: McuSummaryContract['status_kerja'],
	conclusion: string,
	recommendation: string
): MockEncounter {
	return {
		encounter_id: encounterId,
		tanggal_mcu: date,
		perusahaan_saat_mcu: company,
		status_kerja: status,
		status_kerja_setelah_follow_up: null,
		kesimpulan: conclusion,
		saran: recommendation,
		released: true
	};
}

function releasedEncounters(patient: MockPatient) {
	return patient.encounters.filter((item) => item.released);
}

function isAtCompany(item: MockEncounter, companyId: string) {
	return item.perusahaan_saat_mcu.company_id === companyId;
}

function latest(items: MockEncounter[]): McuSummaryContract | null {
	const [newest] = [...items].sort((a, b) => b.tanggal_mcu.localeCompare(a.tanggal_mcu));
	return newest ? toContract(newest) : null;
}

// Membuang field internal mock supaya response hanya berisi field kontrak.
function toContract(item: MockEncounter): McuSummaryContract {
	return {
		encounter_id: item.encounter_id,
		tanggal_mcu: item.tanggal_mcu,
		perusahaan_saat_mcu: item.perusahaan_saat_mcu,
		status_kerja: item.status_kerja,
		status_kerja_setelah_follow_up: item.status_kerja_setelah_follow_up,
		kesimpulan: item.kesimpulan,
		saran: item.saran
	};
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
