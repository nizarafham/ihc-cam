import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ExternalServiceError, ForbiddenError, NotFoundError } from '#lib/server/errors.ts';
import { createRingkasanClient } from './client.server.ts';
import { HEADER } from './contract.ts';
import {
	MOCK_API_KEY,
	MOCK_BASE_URL,
	MOCK_PATIENT_SERVER_ERROR,
	mockFetch
} from './mock.server.ts';
import type { ActingContext } from './types.ts';

const PT_SATU = 'CMP-001';

const pic: ActingContext = { userId: 'user-pic', role: ROLE.PIC, companyId: PT_SATU };
const nurse: ActingContext = { userId: 'user-nurse', role: ROLE.NURSE, companyId: PT_SATU };
const doctor: ActingContext = { userId: 'user-doctor', role: ROLE.DOCTOR, companyId: PT_SATU };

function client(overrides: { apiKey?: string; fetch?: typeof fetch } = {}) {
	return createRingkasanClient({
		fetch: overrides.fetch ?? mockFetch,
		baseUrl: MOCK_BASE_URL,
		apiKey: overrides.apiKey ?? MOCK_API_KEY
	});
}

const MCU_SUMMARY_KEYS = [
	'companyAtMcu',
	'conclusion',
	'encounterId',
	'mcuDate',
	'recommendation',
	'workStatus',
	'workStatusAfterFollowUp'
];
const EMPLOYEE_KEYS = [
	'birthDate',
	'companyEmployeeNumber',
	'department',
	'latestMcu',
	'name',
	'patientId',
	'sex'
];

describe('header peminta (FR-IHC-055)', () => {
	it('mengirim kunci API, identitas, role kontrak, perusahaan, dan request id', async () => {
		const spy = vi.fn(mockFetch);

		const result = await client({ fetch: spy }).getMcuHistory(doctor, 'PAT-000101');

		const init = spy.mock.calls[0]?.[1];
		const headers = new Headers(init?.headers);
		expect(headers.get(HEADER.AUTHORIZATION)).toBe(`Bearer ${MOCK_API_KEY}`);
		expect(headers.get(HEADER.ACTING_USER_ID)).toBe('user-doctor');
		expect(headers.get(HEADER.ACTING_ROLE)).toBe('DOKTER_IHC');
		expect(headers.get(HEADER.ACTING_COMPANY_ID)).toBe(PT_SATU);
		expect(headers.get(HEADER.REQUEST_ID)).toBe(result.requestId);
	});

	it('menolak role di luar kontrak tanpa memanggil medicalcitra', async () => {
		const spy = vi.fn(mockFetch);
		const admin = { ...pic, role: ROLE.IHC_ADMIN } as unknown as ActingContext;

		await expect(client({ fetch: spy }).getMcuHistory(admin, 'PAT-000101')).rejects.toBeInstanceOf(
			ForbiddenError
		);
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('KT-01 autentikasi', () => {
	it('mock menjawab 401 tanpa kunci API', async () => {
		const response = await mockFetch(`${MOCK_BASE_URL}/api/ihc/v1/pasien/PAT-000101/ringkasan-mcu`);

		expect(response.status).toBe(401);
	});

	it('mock menjawab 403 jika header peminta tidak lengkap', async () => {
		const response = await mockFetch(
			`${MOCK_BASE_URL}/api/ihc/v1/pasien/PAT-000101/ringkasan-mcu`,
			{ headers: { [HEADER.AUTHORIZATION]: `Bearer ${MOCK_API_KEY}` } }
		);

		expect(response.status).toBe(403);
	});

	it('kunci salah menjadi ExternalServiceError', async () => {
		await expect(
			client({ apiKey: 'salah' }).getMcuHistory(pic, 'PAT-000101')
		).rejects.toBeInstanceOf(ExternalServiceError);
	});
});

describe('riwayat ringkasan MCU per role', () => {
	it('KT-02: PIC hanya melihat encounter perusahaannya (BR-026)', async () => {
		const { data } = await client().getMcuHistory(pic, 'PAT-000103');

		expect(data.map((item) => item.encounterId)).toEqual(['ENC-2026-0500']);
	});

	it('Perawat disamakan dengan PIC selama D-10 masih PROPOSED', async () => {
		const { data } = await client().getMcuHistory(nurse, 'PAT-000103');

		expect(data.map((item) => item.encounterId)).toEqual(['ENC-2026-0500']);
	});

	it('KT-08: Dokter melihat encounter dari PT sebelumnya (D-39)', async () => {
		const { data } = await client().getMcuHistory(doctor, 'PAT-000103');

		expect(data.map((item) => item.encounterId)).toEqual(['ENC-2026-0500', 'ENC-2025-0777']);
	});

	it('KT-03: pasien tanpa relasi dengan perusahaan dijawab sama dengan pasien yang tidak ada', async () => {
		await expect(client().getMcuHistory(pic, 'PAT-000105')).rejects.toBeInstanceOf(NotFoundError);
		await expect(client().getMcuHistory(pic, 'PAT-TIDAK-ADA')).rejects.toBeInstanceOf(
			NotFoundError
		);
	});

	it('KT-04: encounter yang belum dirilis tidak dikembalikan', async () => {
		const { data } = await client().getMcuHistory(doctor, 'PAT-000106');

		expect(data.map((item) => item.encounterId)).toEqual(['ENC-2024-0300']);
	});

	it('status setelah follow-up ikut dipetakan', async () => {
		const { data } = await client().getMcuHistory(doctor, 'PAT-000104');

		expect(data[0]?.workStatus).toBe('TEMPORARY_UNFIT');
		expect(data[0]?.workStatusAfterFollowUp).toBe('FIT');
	});

	it('error 500 menjadi ExternalServiceError', async () => {
		await expect(client().getMcuHistory(doctor, MOCK_PATIENT_SERVER_ERROR)).rejects.toBeInstanceOf(
			ExternalServiceError
		);
	});
});

describe('daftar karyawan', () => {
	it('mcu_terakhir null untuk pasien tanpa MCU', async () => {
		const { data } = await client().listEmployees(pic, { search: 'siti' });

		expect(data.items).toHaveLength(1);
		expect(data.items[0]?.latestMcu).toBeNull();
	});

	it('MCU terakhir diambil dari encounter perusahaan yang sama', async () => {
		const { data } = await client().listEmployees(pic, { search: 'AHMAD' });

		expect(data.items[0]?.latestMcu?.encounterId).toBe('ENC-2026-0500');
	});

	it('mencari nama dengan singkatan dan NIK perusahaan pendek', async () => {
		const byName = await client().listEmployees(pic, { search: 'moh.' });
		const byNik = await client().listEmployees(pic, { search: '7' });

		expect(byName.data.items.map((item) => item.patientId)).toEqual(['PAT-000104']);
		expect(byNik.data.items.map((item) => item.patientId)).toContain('PAT-000104');
	});

	it('tidak memuat karyawan perusahaan lain', async () => {
		const { data } = await client().listEmployees(pic, { perPage: 100 });

		expect(data.items.map((item) => item.patientId)).not.toContain('PAT-000105');
		expect(data.total).toBe(data.items.length);
	});

	it('memetakan jenis kelamin ke nilai internal', async () => {
		const { data } = await client().listEmployees(pic, { search: 'BUDI' });

		expect(data.items[0]?.sex).toBe('MALE');
	});
});

describe('KT-05 dan AC-IHC-03: hanya field whitelist', () => {
	it('tipe internal tidak memuat field di luar kontrak', async () => {
		const { data: page } = await client().listEmployees(pic, { search: 'BUDI' });
		const { data: history } = await client().getMcuHistory(doctor, 'PAT-000101');
		const [employee] = page.items;

		expect(Object.keys(employee ?? {}).sort()).toEqual(EMPLOYEE_KEYS);
		expect(Object.keys(employee?.latestMcu ?? {}).sort()).toEqual(MCU_SUMMARY_KEYS);
		for (const item of history) expect(Object.keys(item).sort()).toEqual(MCU_SUMMARY_KEYS);
	});

	it('field tambahan dari server dibuang', async () => {
		const leakyFetch: typeof fetch = async (input, init) => {
			const response = await mockFetch(input, init);
			const body = (await response.json()) as { riwayat: Record<string, unknown>[] };
			body.riwayat = body.riwayat.map((item) => ({ ...item, nilai_lab: { hb: 9.1 } }));
			return Response.json(body);
		};

		const { data } = await client({ fetch: leakyFetch }).getMcuHistory(doctor, 'PAT-000101');

		expect(JSON.stringify(data)).not.toContain('nilai_lab');
	});

	it('respons yang tidak sesuai kontrak menjadi ExternalServiceError', async () => {
		const brokenFetch: typeof fetch = () => Promise.resolve(Response.json({ patient_id: 'X' }));

		await expect(
			client({ fetch: brokenFetch }).getMcuHistory(doctor, 'PAT-000101')
		).rejects.toBeInstanceOf(ExternalServiceError);
	});

	it('gangguan jaringan menjadi ExternalServiceError', async () => {
		const failingFetch: typeof fetch = () => Promise.reject(new TypeError('fetch failed'));

		await expect(
			client({ fetch: failingFetch }).getMcuHistory(doctor, 'PAT-000101')
		).rejects.toBeInstanceOf(ExternalServiceError);
	});
});
