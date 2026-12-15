import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ExternalServiceError, ForbiddenError, NotFoundError } from '#lib/server/errors.ts';
import { createRingkasanClient } from './client.server.ts';
import { HEADER, PATH } from './contract.ts';
import {
	MOCK_API_KEY,
	MOCK_BASE_URL,
	MOCK_REGISTRATION_SERVER_ERROR,
	mockFetch
} from './mock.server.ts';
import type { ActingContext } from './types.ts';

const PT_SATU = 'CMP-001';
const BUDI = '4936';
const AHMAD = '4938';
const LUTHFI = '4939';
const DEWI = '4940';
const RINA = '4941';
// Tahun 2026, jadi yang diminta 2026, 2025, dan 2024.
const NOW = new Date('2026-12-14T03:00:00Z');

const pic: ActingContext = { userId: 'user-pic', role: ROLE.PIC, companyId: PT_SATU };
const staff: ActingContext = {
	userId: 'user-staff',
	role: ROLE.CLINIC_STAFF,
	companyId: PT_SATU
};

function client(overrides: { apiKey?: string; fetch?: typeof fetch } = {}) {
	return createRingkasanClient({
		fetch: overrides.fetch ?? mockFetch,
		baseUrl: MOCK_BASE_URL,
		apiKey: overrides.apiKey ?? MOCK_API_KEY
	});
}

const history = (acting: ActingContext, registrationId: string, now = NOW) =>
	client().getMcuHistory(acting, registrationId, now);

const mcuDates = async (acting: ActingContext, registrationId: string) =>
	(await history(acting, registrationId)).data.summaries.map((item) => item.mcuDate);

const MCU_SUMMARY_KEYS = ['doctorName', 'encounterId', 'mcuDate', 'recommendations', 'workStatus'];
const EMPLOYEE_KEYS = [
	'birthDate',
	'companyEmployeeNumber',
	'department',
	'latestMcu',
	'name',
	'registrationId',
	'sex'
];

describe('header peminta (FR-IHC-055)', () => {
	it('mengirim kunci API, identitas, role kontrak, perusahaan, request id, dan tahun', async () => {
		const spy = vi.fn(mockFetch);

		const result = await client({ fetch: spy }).getMcuHistory(staff, BUDI, NOW);

		const [input, init] = spy.mock.calls[0] ?? [];
		const headers = new Headers(init?.headers);
		expect(headers.get(HEADER.AUTHORIZATION)).toBe(`Bearer ${MOCK_API_KEY}`);
		expect(headers.get(HEADER.ACTING_USER_ID)).toBe('user-staff');
		expect(headers.get(HEADER.ACTING_ROLE)).toBe('DOKTER_IHC');
		expect(headers.get(HEADER.ACTING_COMPANY_ID)).toBe(PT_SATU);
		expect(headers.get(HEADER.REQUEST_ID)).toBe(result.requestId);
		const url = new URL(input instanceof Request ? input.url : String(input));
		expect(url.pathname).toBe(PATH.mcuResume(BUDI));
		expect(url.searchParams.get('years')).toBe('2026,2025,2024');
	});

	it('menolak role di luar kontrak tanpa memanggil medicalcitra', async () => {
		const spy = vi.fn(mockFetch);
		const admin = { ...pic, role: ROLE.IHC_ADMIN } as unknown as ActingContext;

		await expect(client({ fetch: spy }).getMcuHistory(admin, BUDI)).rejects.toBeInstanceOf(
			ForbiddenError
		);
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('KT-01 autentikasi', () => {
	const resumeUrl = `${MOCK_BASE_URL}${PATH.mcuResume(BUDI)}?years=2026`;

	it('mock menjawab 401 tanpa kunci API', async () => {
		expect((await mockFetch(resumeUrl)).status).toBe(401);
	});

	it('mock menjawab 403 jika header peminta tidak lengkap', async () => {
		const response = await mockFetch(resumeUrl, {
			headers: { [HEADER.AUTHORIZATION]: `Bearer ${MOCK_API_KEY}` }
		});

		expect(response.status).toBe(403);
	});

	it('kunci salah menjadi ExternalServiceError', async () => {
		await expect(client({ apiKey: 'salah' }).getMcuHistory(pic, BUDI)).rejects.toBeInstanceOf(
			ExternalServiceError
		);
	});
});

describe('resume MCU per role', () => {
	it('KT-02: PIC hanya melihat MCU di perusahaannya (BR-026)', async () => {
		expect(await mcuDates(pic, AHMAD)).toEqual(['2026-04-02']);
	});

	it('KT-08: Dokter/Perawat melihat MCU dari PT sebelumnya (D-39, D-69)', async () => {
		expect(await mcuDates(staff, AHMAD)).toEqual(['2026-04-02', '2025-06-01']);
	});

	it('KT-03: pasien tanpa relasi dengan perusahaan dijawab sama dengan pasien yang tidak ada', async () => {
		await expect(history(pic, DEWI)).rejects.toBeInstanceOf(NotFoundError);
		await expect(history(pic, '99999')).rejects.toBeInstanceOf(NotFoundError);
	});

	it('KT-04: MCU yang belum dirilis tidak dikembalikan', async () => {
		expect(await mcuDates(staff, RINA)).toEqual(['2024-03-05']);
	});

	it('hanya tahun yang diminta: tahun berjalan dan dua tahun sebelumnya', async () => {
		const { data } = await history(staff, BUDI, new Date('2028-06-01T03:00:00Z'));

		expect(data.summaries.map((item) => item.mcuDate)).toEqual(['2026-03-12']);
	});

	it('error 500 menjadi ExternalServiceError', async () => {
		await expect(history(staff, MOCK_REGISTRATION_SERVER_ERROR)).rejects.toBeInstanceOf(
			ExternalServiceError
		);
	});
});

describe('pemetaan resume ke ringkasan (D-82)', () => {
	it('satu MCU per tanggal: KATEGORI menjadi status, ANJURAN menjadi daftar anjuran', async () => {
		const { data } = await history(staff, BUDI);

		expect(data.bmi).toEqual({ score: 23.88, category: 'Overweight' });
		expect(data.summaries[0]).toEqual({
			encounterId: `${BUDI}-2026-03-12`,
			mcuDate: '2026-03-12',
			workStatus: 'FIT_WITH_RECOMMENDATION',
			doctorName: 'dr. Contoh Satu',
			recommendations: ['Diet rendah karbohidrat dan lemak', 'Olah raga teratur, Makan teratur']
		});
	});

	it('MCU yang kategorinya belum diisi tetap tampil dengan status kosong', async () => {
		const { data } = await history(staff, LUTHFI);

		expect(data.summaries.map((item) => [item.mcuDate, item.workStatus])).toEqual([
			['2026-11-20', null],
			['2026-02-20', 'TEMPORARY_UNFIT']
		]);
	});

	it('kategori di luar FIT, FIT WITH NOTE, dan UNFIT ditolak', async () => {
		const strangeFetch: typeof fetch = async (input, init) => {
			const response = await mockFetch(input, init);
			const body = (await response.json()) as {
				data: { resumes_by_year: Record<string, { type: string; result: string }[]> };
			};
			for (const items of Object.values(body.data.resumes_by_year)) {
				for (const item of items) if (item.type === 'KATEGORI') item.result = 'LAYAK';
			}
			return Response.json(body);
		};

		await expect(
			client({ fetch: strangeFetch }).getMcuHistory(staff, BUDI, NOW)
		).rejects.toBeInstanceOf(ExternalServiceError);
	});
});

describe('daftar karyawan', () => {
	it('mcu_terakhir null untuk pasien tanpa MCU', async () => {
		const { data } = await client().listEmployees(pic, { search: 'siti' });

		expect(data.items).toHaveLength(1);
		expect(data.items[0]?.latestMcu).toBeNull();
	});

	it('MCU terakhir diambil dari MCU perusahaan yang sama', async () => {
		const { data } = await client().listEmployees(pic, { search: 'AHMAD' });

		expect(data.items[0]?.latestMcu).toEqual({ mcuDate: '2026-04-02', workStatus: 'FIT' });
	});

	it('mencari nama dengan singkatan dan NIK perusahaan pendek', async () => {
		const byName = await client().listEmployees(pic, { search: 'moh.' });
		const byNik = await client().listEmployees(pic, { search: '7' });

		expect(byName.data.items.map((item) => item.registrationId)).toEqual([LUTHFI]);
		expect(byNik.data.items.map((item) => item.registrationId)).toContain(LUTHFI);
		expect(byName.data.items[0]?.latestMcu).toEqual({ mcuDate: '2026-11-20', workStatus: null });
	});

	it('tidak memuat karyawan perusahaan lain', async () => {
		const { data } = await client().listEmployees(pic, { perPage: 100 });

		expect(data.items.map((item) => item.registrationId)).not.toContain(DEWI);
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
		const { data } = await history(staff, BUDI);
		const [employee] = page.items;

		expect(Object.keys(employee ?? {}).sort()).toEqual(EMPLOYEE_KEYS);
		expect(Object.keys(employee?.latestMcu ?? {}).sort()).toEqual(['mcuDate', 'workStatus']);
		expect(Object.keys(data).sort()).toEqual(['bmi', 'summaries']);
		for (const item of data.summaries) expect(Object.keys(item).sort()).toEqual(MCU_SUMMARY_KEYS);
	});

	it('field tambahan dari server dibuang, termasuk data pasien dari medicalcitra', async () => {
		const leakyFetch: typeof fetch = async (input, init) => {
			const response = await mockFetch(input, init);
			const body = (await response.json()) as {
				data: { resumes_by_year: Record<string, Record<string, unknown>[]> };
			};
			for (const [year, items] of Object.entries(body.data.resumes_by_year)) {
				body.data.resumes_by_year[year] = items.map((item) => ({
					...item,
					nilai_lab: { hb: 9.1 }
				}));
			}
			return Response.json(body);
		};

		const { data } = await client({ fetch: leakyFetch }).getMcuHistory(staff, BUDI, NOW);

		const text = JSON.stringify(data);
		expect(text).not.toContain('nilai_lab');
		expect(text).not.toContain('age_detail');
		expect(text).not.toContain('no_mcu');
	});

	it('respons yang tidak sesuai kontrak menjadi ExternalServiceError', async () => {
		const brokenFetch: typeof fetch = () =>
			Promise.resolve(Response.json({ status: 'success', data: { registration_id: 1 } }));

		await expect(client({ fetch: brokenFetch }).getMcuHistory(staff, BUDI)).rejects.toBeInstanceOf(
			ExternalServiceError
		);
	});

	it('gangguan jaringan menjadi ExternalServiceError', async () => {
		const failingFetch: typeof fetch = () => Promise.reject(new TypeError('fetch failed'));

		await expect(client({ fetch: failingFetch }).getMcuHistory(staff, BUDI)).rejects.toBeInstanceOf(
			ExternalServiceError
		);
	});
});
