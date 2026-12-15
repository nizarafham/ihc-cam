import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { dummyPatient, dummyProcedure, type Patient } from './dummy.ts';
import { confirm, login, notice, open } from './session.ts';

// Dokter dan perawat punya akun sendiri dengan hak yang sama (D-69).
const STAFF_SATU = 'perawat.satu@ihc.test';
const DOCTOR_SATU = 'dokter.satu@ihc.test';
const PHARMACIST = 'farmasi.cam@ihc.test';
const ADMIN_SATU = 'admin.satu@ihc.test';
const PIC_SATU = 'pic.satu@ihc.test';
const PIC_DUA = 'pic.dua@ihc.test';
const STAFF_DUA = 'perawat.dua@ihc.test';
const CLINIC_SATU = 'IHC Contoh Satu';
const SUPPLY = { code: 'BHP-002', name: 'Sarung tangan' };

// Test memakai stok dan antrean klinik yang sama, jadi berjalan berurutan.
test.describe.configure({ mode: 'serial' });

// Membuka beberapa alamat langsung, seperti diketik di browser, dengan satu akun.
async function openAs(browser: Browser, email: string, paths: string[]) {
	const context = await browser.newContext();
	await login(await context.newPage(), email);
	return Promise.all(
		paths.map(async (path) => {
			const page = await context.newPage();
			const response = await page.goto(path);
			return { page, status: response?.status() };
		})
	);
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

async function choose(page: Page, label: string, option: string | RegExp) {
	await page.getByLabel(label, { exact: true }).click();
	await page.getByRole('option', { name: option }).click();
}

async function submitDialog(dialog: Locator, button: string) {
	await dialog.getByRole('button', { name: button }).click();
	await expect(dialog).toBeHidden();
}

async function registerVisit(page: Page, patient: Patient) {
	await open(page, '/kunjungan/baru');
	await page.getByLabel('NIK karyawan').fill(patient.employeeNumber);
	await page.getByLabel('Nama', { exact: true }).fill(patient.name);
	await page.getByLabel('Tanggal lahir').fill(patient.birthDate);
	await choose(page, 'Jenis kelamin', patient.sex);
	await page.getByRole('button', { name: 'Simpan dan mulai' }).click();
	await confirm(page, 'Simpan dan mulai');
	await expect(heading(page, patient.name)).toBeVisible();
	await page.waitForLoadState('networkidle');
	return new URL(page.url()).pathname;
}

// Pasien dengan NIK tetap (cocok dengan data MCU contoh) mungkin sudah terdaftar dari run sebelumnya.
async function startVisit(page: Page, patient: Patient) {
	await open(page, '/kunjungan/baru');
	await page.getByLabel('NIK atau nama').fill(patient.employeeNumber);
	const option = page.getByRole('option', { name: new RegExp(patient.name) });
	const notFound = page.getByText('Tidak ada data pasien');
	await expect(option.or(notFound)).toBeVisible();
	if (await notFound.isVisible()) return registerVisit(page, patient);
	await option.click();
	await page.getByRole('button', { name: 'Mulai kunjungan' }).click();
	await confirm(page, 'Mulai');
	await expect(heading(page, patient.name)).toBeVisible();
	await page.waitForLoadState('networkidle');
	return new URL(page.url()).pathname;
}

async function fillAssessment(page: Page, complaint: string) {
	await page.getByLabel('Keluhan utama').fill(complaint);
	await choose(page, 'Triase', /Kuning/);
	await page.getByLabel('Sistolik (mmHg)').fill('120');
	await page.getByLabel('Diastolik (mmHg)').fill('80');
	await page.getByRole('button', { name: 'Simpan asesmen' }).click();
	await confirm(page, 'Simpan');
	await expect(page.getByText('Asesmen disimpan.')).toBeVisible();
}

async function finishVisit(page: Page, closingNote: string) {
	await page.getByRole('button', { name: 'Selesaikan kunjungan' }).click();
	const dialog = page.getByRole('dialog');
	await choose(page, 'Hasil kunjungan', 'Pulang');
	await dialog.getByLabel('Catatan penutup').fill(closingNote);
	await dialog.getByRole('button', { name: 'Selesai dan kunci' }).click();
	await confirm(page, 'Selesai dan kunci');
	await expect(dialog).toBeHidden();
	await expect(page.getByText(/^Pulang,/)).toBeVisible();
}

async function cancelVisit(page: Page) {
	await page.getByRole('button', { name: 'Batalkan kunjungan' }).click();
	const dialog = page.getByRole('alertdialog');
	await dialog.getByLabel('Alasan').fill('Selesai uji coba');
	await submitDialog(dialog, 'Batalkan kunjungan');
	await expect(page.getByText(/^Dibatalkan,/)).toBeVisible();
}

// Posisi gulir setelah dua frame, supaya gulir yang dijadwalkan pop-up sudah terjadi.
function scrollAfterPaint(page: Page) {
	return page.evaluate(
		() =>
			new Promise<number>((done) =>
				requestAnimationFrame(() => requestAnimationFrame(() => done(window.scrollY)))
			)
	);
}

async function readStock(page: Page): Promise<number> {
	await page.goto(`/stok?cari=${SUPPLY.code}`);
	await expect(page.getByRole('heading', { name: 'Stok', exact: true })).toBeVisible();
	const row = page.getByRole('row').filter({ hasText: SUPPLY.code });
	if ((await row.count()) === 0) return 0;
	const saldo = await row.getByRole('cell').nth(3).locator('p').first().innerText();
	return Number(saldo.replace(/\D/g, ''));
}

async function addClinicStock(page: Page) {
	await login(page, PHARMACIST);
	await open(page, '/stok/penyesuaian');
	await choose(page, 'Lokasi', CLINIC_SATU);
	await page.getByLabel('Item', { exact: true }).click();
	await page.getByPlaceholder('Cari kode atau nama').fill(SUPPLY.code);
	await page.getByRole('option', { name: new RegExp(SUPPLY.code) }).click();
	await page.getByRole('button', { name: 'Pilih', exact: true }).click();
	await page.getByLabel('Jumlah', { exact: true }).fill('20');
	await page.getByLabel('Alasan').fill('Stok uji coba E2E');
	await page.getByRole('button', { name: 'Catat' }).click();
	await confirm(page, 'Catat');
	await expect(page.getByText('Pergerakan stok dicatat.')).toBeVisible();
}

test('kunjungan tanpa dokter: biodata, asesmen, obat, selesai, stok berkurang (D-67, D-68)', async ({
	browser
}) => {
	await addClinicStock(await browser.newPage());
	const staff = await browser.newPage();
	await login(staff, STAFF_SATU);
	const stockBefore = await readStock(staff);

	const patient = dummyPatient();
	await registerVisit(staff, patient);

	// Isian yang belum disimpan menahan tombol selesai.
	const finish = staff.getByRole('button', { name: 'Selesaikan kunjungan' });
	await staff.getByLabel('Keluhan utama').fill('Tangan tergores');
	await expect(finish).toBeDisabled();
	await fillAssessment(staff, 'Tangan tergores');
	await expect(finish).toBeEnabled();

	// Membuka pilihan obat tidak menggulir halaman ke atas.
	const picker = staff.getByLabel('Obat atau BHP');
	await picker.scrollIntoViewIfNeeded();
	const scrollTop = await staff.evaluate(() => window.scrollY);
	expect(scrollTop).toBeGreaterThan(0);
	await picker.click();
	await expect(staff.getByPlaceholder('Cari kode atau nama')).toBeFocused();
	expect(await scrollAfterPaint(staff)).toBe(scrollTop);
	await staff.getByPlaceholder('Cari kode atau nama').fill(SUPPLY.code);
	await staff.getByRole('option', { name: new RegExp(SUPPLY.code) }).click();
	await staff.getByLabel('Jumlah', { exact: true }).fill('3');
	await staff.getByRole('button', { name: 'Beri obat' }).click();
	await confirm(staff, 'Berikan obat');
	await expect(staff.getByText(`${SUPPLY.name}, 3 pasang`)).toBeVisible();

	await finishVisit(staff, 'Luka dibersihkan dan dibalut');
	await expect(staff.getByRole('button', { name: 'Simpan asesmen' })).toHaveCount(0);

	await open(staff, `/kunjungan/riwayat?cari=${patient.employeeNumber}`);
	const row = staff.getByRole('row').filter({ hasText: patient.name });
	await expect(row.getByRole('cell').nth(5)).toHaveText(/^\d+ mnt$/);
	expect(await readStock(staff)).toBe(stockBefore - 3);
});

test('kunjungan dengan dokter: kirim, SOAP, observasi, selesai, surat sakit tanpa diagnosis (D-66)', async ({
	browser
}) => {
	const nurse = await browser.newPage();
	await login(nurse, STAFF_SATU);
	const path = await registerVisit(nurse, dummyPatient());
	// Nomor kunjungan memuat kode perusahaan dan tanggal, bukan id database (D-79).
	expect(path).toMatch(/^\/kunjungan\/KJ-CMP-001-\d{8}-\d{4,}$/);
	await fillAssessment(nurse, 'Demam dan batuk');
	await nurse.getByRole('button', { name: 'Kirim ke dokter' }).click();
	await confirm(nurse, 'Kirim');
	await expect(nurse.getByText('Menunggu dokter').first()).toBeVisible();

	const page = await browser.newPage();
	await login(page, DOCTOR_SATU);
	await open(page, path);
	await page.getByRole('button', { name: 'Mulai periksa' }).click();
	await confirm(page, 'Mulai periksa');
	await page.getByLabel('Subjective').fill('Demam 2 hari, batuk kering');
	await page.getByLabel('Objective').fill('Faring hiperemis');
	await page.getByLabel('Assessment').fill('ISPA');
	await page.getByLabel('Plan').fill('Istirahat, minum obat');
	await page.getByRole('button', { name: 'Tambah diagnosis' }).click();
	await page.getByPlaceholder('Cari kode atau nama penyakit').fill('J06.9');
	await page.getByRole('option', { name: /J06\.9/ }).click();
	await page.getByRole('button', { name: 'Simpan SOAP' }).click();
	await confirm(page, 'Simpan');
	await expect(page.getByText('SOAP disimpan.')).toBeVisible();

	await page.getByRole('button', { name: 'Observasi' }).click();
	const observation = page.getByRole('alertdialog');
	await observation.getByLabel('Catatan observasi').fill('Pantau suhu 30 menit');
	await submitDialog(observation, 'Observasi');
	await page.getByRole('button', { name: 'Evaluasi ulang' }).click();
	await confirm(page, 'Evaluasi ulang');

	await page.getByRole('button', { name: 'Buat surat sakit' }).click();
	await page.getByLabel('Nama dokter').fill('dr. Contoh Satu');
	await page.getByRole('dialog').getByRole('button', { name: 'Buat surat' }).click();
	await confirm(page, 'Buat surat');
	await expect(page.getByRole('dialog')).toBeHidden();

	await finishVisit(page, 'Istirahat di rumah');

	await page.getByRole('link', { name: 'PDF' }).click();
	await expect(heading(page, 'Surat keterangan sakit')).toBeVisible();
	await expect(page).toHaveURL(/\/surat\/SS-CMP-001-\d{8}-\d{4,}$/);
	await expect(page.getByText(/^Nomor SS-CMP-001-\d{8}-\d{4,}$/)).toBeVisible();
	await expect(page.getByText('1 hari')).toBeVisible();
	await expect(page.getByText('dr. Contoh Satu')).toBeVisible();
	await expect(page.getByText(/J06|ISPA/)).toHaveCount(0);
});

test('ringkasan MCU tampil untuk pasien yang cocok (AC-21)', async ({ page }) => {
	await login(page, STAFF_SATU);
	await startVisit(page, {
		name: 'BUDI SANTOSO',
		employeeNumber: 'EMP-0012',
		birthDate: '1990-05-12',
		sex: 'Laki-laki'
	});

	await expect(page.getByText('Diet rendah karbohidrat dan lemak')).toBeVisible();
	await expect(page.getByText('23,88 (Overweight)')).toBeVisible();
	await cancelVisit(page);
});

test('medicalcitra gangguan: kunjungan tetap bisa dicatat (AC-IHC-02)', async ({ page }) => {
	await login(page, STAFF_SATU);
	await startVisit(page, {
		name: 'HENDRA GUNAWAN',
		employeeNumber: 'EMP-0500',
		birthDate: '1985-07-07',
		sex: 'Laki-laki'
	});

	await expect(page.getByText('Ringkasan MCU belum tersedia.')).toBeVisible();
	await fillAssessment(page, 'Pusing');
	await cancelVisit(page);
});

test('PIC ditolak dan klinik lain mendapat 404 (ERR-17)', async ({ browser }) => {
	const staff = await browser.newPage();
	await login(staff, STAFF_SATU);
	const path = await registerVisit(staff, dummyPatient());

	const pic = await browser.newPage();
	await login(pic, 'pic.satu@ihc.test');
	expect((await pic.goto('/kunjungan'))?.status()).toBe(403);
	expect((await pic.goto(path))?.status()).toBe(403);

	const otherClinic = await browser.newPage();
	await login(otherClinic, 'perawat.dua@ihc.test');
	expect((await otherClinic.goto(path))?.status()).toBe(404);

	await cancelVisit(staff);
});

test('pindah antar-kunjungan tidak membawa isian pasien lain', async ({ page }) => {
	await login(page, STAFF_SATU);
	const first = dummyPatient();
	const firstPath = await registerVisit(page, first);
	const second = dummyPatient();
	const secondPath = await registerVisit(page, second);

	// Navigasi langsung antar dua kunjungan memakai komponen halaman yang sama.
	await page.getByLabel('Keluhan utama').fill('Keluhan pasien kedua');
	await page
		.locator('main')
		.last()
		.evaluate((main, href) => {
			const link = document.createElement('a');
			link.href = href;
			link.textContent = 'Pindah';
			main.prepend(link);
		}, firstPath);
	await page.getByRole('link', { name: 'Pindah' }).click();
	await expect(heading(page, first.name)).toBeVisible();
	await expect(page.getByLabel('Keluhan utama')).toHaveValue('');
	await cancelVisit(page);

	await open(page, secondPath);
	await cancelVisit(page);
});

test('hover di antrean tidak memuat rekam medis, karena akan tercatat sebagai akses', async ({
	page
}) => {
	await login(page, STAFF_SATU);
	const patient = dummyPatient();
	const path = await registerVisit(page, patient);
	await open(page, '/kunjungan');

	const loaded: string[] = [];
	page.on('request', (request) => loaded.push(new URL(request.url()).pathname));
	const row = page.getByRole('row').filter({ hasText: patient.employeeNumber });
	const link = row.getByRole('link', { name: 'Lihat' });
	await link.hover();
	await page.waitForTimeout(500);
	expect(loaded.filter((pathname) => pathname.startsWith(path))).toEqual([]);

	await link.click();
	await expect(heading(page, patient.name)).toBeVisible();
	expect(loaded.filter((pathname) => pathname.startsWith(path))).not.toEqual([]);
	await cancelVisit(page);
});

test('pasien pindah perusahaan: riwayat tetap satu, klinik lama tidak lagi membukanya (D-70)', async ({
	browser
}) => {
	const oldClinic = await browser.newPage();
	await login(oldClinic, STAFF_SATU);
	const patient = dummyPatient();
	const oldVisitPath = await registerVisit(oldClinic, patient);
	await cancelVisit(oldClinic);
	await oldClinic.getByRole('link', { name: 'Biodata dan riwayat pasien' }).click();
	await oldClinic.waitForURL(/\/kunjungan\/pasien\/\d+$/);
	const patientPath = new URL(oldClinic.url()).pathname;

	const newClinic = await browser.newPage();
	await login(newClinic, 'perawat.dua@ihc.test');
	await open(newClinic, '/kunjungan/baru');
	await newClinic.getByLabel('NIK karyawan').fill(`${patient.employeeNumber}-B`);
	await newClinic.getByLabel('Nama', { exact: true }).fill(patient.name);
	await newClinic.getByLabel('Tanggal lahir').fill(patient.birthDate);
	await choose(newClinic, 'Jenis kelamin', patient.sex);
	await newClinic.getByRole('button', { name: 'Simpan dan mulai' }).click();
	await confirm(newClinic, 'Simpan dan mulai');
	await expect(newClinic.getByText('terdaftar di PT CONTOH SATU')).toBeVisible();
	await newClinic.getByRole('button', { name: 'Pindahkan dan mulai' }).click();
	await confirm(newClinic, 'Pindahkan dan mulai');
	await expect(heading(newClinic, patient.name)).toBeVisible();
	await cancelVisit(newClinic);

	await open(newClinic, patientPath);
	await expect(newClinic.getByText('PT CONTOH SATU → PT CONTOH DUA')).toBeVisible();
	await expect(newClinic.getByRole('row').filter({ hasText: CLINIC_SATU })).toHaveCount(1);
	await expect(newClinic.getByRole('row').filter({ hasText: 'IHC Contoh Dua' })).toHaveCount(1);
	expect((await newClinic.goto(oldVisitPath))?.status()).toBe(200);

	expect((await oldClinic.goto(patientPath))?.status()).toBe(404);
	expect((await oldClinic.goto(oldVisitPath))?.status()).toBe(200);

	// Percobaan membukanya tercatat di audit log (D-88).
	const superadmin = await browser.newPage();
	await login(superadmin, 'superadmin@ihc.test');
	await superadmin.goto('/admin/audit?tampil=50');
	const denied = superadmin.getByRole('row').filter({ hasText: 'ACCESS_DENIED' });
	const patientId = patientPath.split('/').at(-1) ?? '';
	await expect(denied.filter({ hasText: `patient:${patientId}` })).toContainText('CMP-002');
});

test('alergi dari asesmen terlihat di kunjungan berikutnya dan saat memberi obat (D-84, D-87)', async ({
	page
}) => {
	await login(page, STAFF_SATU);
	const patient = dummyPatient();
	await registerVisit(page, patient);
	await expect(page.getByText('Belum ditanyakan').first()).toBeVisible();
	await choose(page, 'Alergi', /^Ada alergi/);
	await page.getByLabel('Penyebab alergi').fill('Amoxicillin');
	await fillAssessment(page, 'Gatal di lengan');
	await finishVisit(page, 'Boleh kembali bekerja');

	await startVisit(page, patient);
	const alert = page.getByRole('alert').filter({ hasText: 'Alergi: Amoxicillin' });
	await expect(alert).toBeVisible();
	await expect(page.getByLabel('Penyebab alergi')).toHaveValue('Amoxicillin');

	await page.getByLabel('Obat atau BHP').click();
	await page.getByPlaceholder('Cari kode atau nama').fill(SUPPLY.code);
	await page.getByRole('option', { name: new RegExp(SUPPLY.code) }).click();
	await page.getByLabel('Jumlah', { exact: true }).fill('1');
	await page.getByRole('button', { name: 'Beri obat' }).click();
	const question = page.getByRole('alertdialog');
	await expect(question).toContainText('Pasien alergi: Amoxicillin.');
	await question.getByRole('button', { name: 'Batal' }).click();
	const visitPath = new URL(page.url()).pathname;

	await page.getByRole('link', { name: 'Biodata dan riwayat pasien' }).click();
	await expect(page).toHaveURL(/\/kunjungan\/pasien\/\d+$/);
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Jabatan').fill('Operator');
	await page.getByLabel('Ruangan kerja').fill('Gedung B');
	await page.getByLabel('Nomor HP').fill('0812 0000 0001');
	await page.getByLabel('Alamat').fill('Jl. Contoh 1');
	await page.getByRole('button', { name: 'Simpan biodata' }).click();
	await confirm(page, 'Simpan');
	await expect(page.getByText('Biodata disimpan.')).toBeVisible();
	await choose(page, 'Alergi', 'Tidak ada alergi');
	await page.getByRole('button', { name: 'Simpan alergi' }).click();
	await confirm(page, 'Simpan');
	await expect(alert).toHaveCount(0);
	await page.reload();
	await expect(page.getByLabel('Jabatan')).toHaveValue('Operator');
	await expect(page.getByLabel('Nomor HP')).toHaveValue('0812 0000 0001');

	await open(page, visitPath);
	await cancelVisit(page);
});

test('tindakan: kode dibuat otomatis, nama tidak boleh dobel, harga per perusahaan, dicatat di kunjungan (D-73)', async ({
	browser
}) => {
	const procedure = dummyProcedure();
	const admin = await browser.newPage();
	await login(admin, ADMIN_SATU);
	await open(admin, '/tindakan');
	await admin.getByRole('button', { name: 'Tambah Tindakan' }).click();
	const dialog = admin.getByRole('dialog');
	await expect(dialog.getByLabel('Kode')).toHaveCount(0);
	await dialog.getByLabel('Nama tindakan').fill(procedure.name);
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(admin, 'Tambah');
	await expect(dialog).toBeHidden();
	const added = notice(admin, 'success').filter({ hasText: procedure.name });
	await expect(added).toContainText(/ditambahkan dengan kode TND-\d+\./);
	const code = /TND-\d+/.exec(await added.innerText())?.[0] ?? '';

	// Nama yang sama ditolak, walau huruf besar-kecilnya beda.
	await admin.getByRole('button', { name: 'Tambah Tindakan' }).click();
	await dialog.getByLabel('Nama tindakan').fill(procedure.name.toUpperCase());
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(admin, 'Tambah');
	await expect(
		notice(admin, 'error').filter({ hasText: 'Nama tindakan sudah ada.' })
	).toBeVisible();
	await expect(dialog).toBeVisible();
	await admin.keyboard.press('Escape');

	await open(admin, `/tindakan?cari=${code}`);
	await admin
		.getByRole('row')
		.filter({ hasText: procedure.name })
		.getByRole('link', { name: 'Harga' })
		.click();
	await expect(admin).toHaveTitle(/ · Tindakan · IHC$/);
	await admin.waitForLoadState('networkidle');
	// Admin IHC hanya melihat harga perusahaannya sendiri.
	await expect(admin.getByRole('row').filter({ hasText: 'PT CONTOH DUA' })).toHaveCount(0);
	const satu = admin.getByRole('row').filter({ hasText: 'PT CONTOH SATU' });
	await satu.getByLabel('Harga PT CONTOH SATU').fill('0');
	await satu.getByRole('button', { name: 'Simpan' }).click();
	await confirm(admin, 'Simpan');
	await expect(notice(admin, 'success')).toContainText('Harga disimpan.');
	await admin.reload();
	await expect(satu.getByText('Gratis')).toBeVisible();

	const staff = await browser.newPage();
	await login(staff, STAFF_SATU);
	await registerVisit(staff, dummyPatient());
	await staff.getByLabel('Tindakan', { exact: true }).click();
	await staff.getByPlaceholder('Cari kode atau nama').fill(code);
	await staff.getByRole('option', { name: new RegExp(procedure.name) }).click();
	await staff.getByLabel('Berapa kali').fill('2');
	await staff.getByRole('button', { name: 'Catat tindakan' }).click();
	await confirm(staff, 'Catat tindakan');
	await expect(staff.getByText(`${procedure.name}, 2 kali`)).toBeVisible();

	await staff.getByRole('button', { name: 'Batalkan', exact: true }).click();
	const reason = staff.getByRole('alertdialog');
	await reason.getByLabel('Alasan').fill('Salah pilih tindakan');
	await submitDialog(reason, 'Batalkan');
	await expect(staff.getByText('Salah pilih tindakan')).toBeVisible();
	await cancelVisit(staff);
});

test('riwayat kunjungan di halaman pasien punya Excel dan PDF (D-81)', async ({ page }) => {
	await login(page, STAFF_SATU);
	const patient = dummyPatient();
	const visitPath = await registerVisit(page, patient);
	await page.getByRole('link', { name: 'Biodata dan riwayat pasien' }).click();
	await expect(page).toHaveURL(/\/kunjungan\/pasien\/\d+$/);
	await page.waitForLoadState('networkidle');
	const patientPath = new URL(page.url()).pathname;

	// Link dari resolve() bisa relatif, jadi dibandingkan setelah diubah ke URL lengkap.
	const urlOf = async (link: Locator) =>
		new URL((await link.getAttribute('href')) ?? '', page.url());
	const excelUrl = await urlOf(page.getByRole('link', { name: 'Excel' }));
	expect(excelUrl.pathname).toBe('/laporan/kunjungan-pasien/excel');
	expect(excelUrl.searchParams.get('id')).toBe(patientPath.split('/').at(-1));
	expect((await page.request.get(excelUrl.href)).status()).toBe(200);

	await page.addInitScript(() => {
		window.print = () => document.body.setAttribute('data-printed', 'true');
	});
	await page.getByRole('link', { name: 'PDF' }).click();
	await expect(heading(page, 'Riwayat Kunjungan Pasien')).toBeVisible();
	await expect(page.getByText(patient.name)).toBeVisible();
	await expect(page.getByRole('row').filter({ hasText: visitPath.split('/').at(-1) })).toHaveCount(
		1
	);
	const back = await urlOf(page.getByRole('link', { name: 'Riwayat Kunjungan Pasien' }));
	expect(back.pathname).toBe(patientPath);

	await open(page, visitPath);
	await cancelVisit(page);
});

test('PIC melihat ringkasan MCU perusahaannya dan kunjungan IHC tanpa keluhan (D-75)', async ({
	browser
}) => {
	const staff = await browser.newPage();
	await login(staff, STAFF_SATU);
	const patient = dummyPatient();
	await registerVisit(staff, patient);
	await fillAssessment(staff, 'Keluhan rahasia pasien');
	await finishVisit(staff, 'Catatan penutup rahasia');

	const pic = await browser.newPage();
	await login(pic, PIC_SATU);
	await open(pic, `/pic/kunjungan?cari=${patient.employeeNumber}`);
	const visitRow = pic.getByRole('row').filter({ hasText: patient.name });
	await expect(visitRow).toContainText('Pulang');
	// Waktu kunjungan dari jam mulai sampai jam selesai.
	await expect(visitRow).toContainText(/\d{2}\.\d{2} – (.+, )?\d{2}\.\d{2}/);
	await expect(pic.getByText('Keluhan rahasia pasien')).toHaveCount(0);
	await expect(pic.getByText('Catatan penutup rahasia')).toHaveCount(0);

	// AHMAD FAUZI pindah dari PT CONTOH DUA: MCU di PT sebelumnya tidak tampil (D-10).
	await open(pic, '/pic/karyawan?cari=AHMAD');
	await pic
		.getByRole('row')
		.filter({ hasText: 'AHMAD FAUZI' })
		.getByRole('link', { name: 'Riwayat MCU' })
		.click();
	await expect(heading(pic, 'AHMAD FAUZI')).toBeVisible();
	await expect(pic.getByText('Lanjutkan obat darah tinggi rutin')).toBeVisible();
	await expect(pic.getByText('Rujuk ke dokter penyakit dalam')).toHaveCount(0);
	// BMI hanya untuk Dokter/Perawat IHC (D-82).
	await expect(pic.getByText('BMI')).toHaveCount(0);
});

test('PIC yang mengetik alamat milik perusahaan lain tidak mendapat datanya (AC-28, ERR-17)', async ({
	browser
}) => {
	const staff = await browser.newPage();
	await login(staff, STAFF_DUA);
	const patient = dummyPatient();
	await registerVisit(staff, patient);
	await fillAssessment(staff, 'Pusing');
	await finishVisit(staff, 'Selesai');

	// DEWI LESTARI dan kunjungan di atas milik PT CONTOH DUA (CMP-002).
	const listPaths = [
		{ path: '/pic/karyawan?perusahaan=CMP-002&cari=DEWI', name: 'DEWI LESTARI' },
		{ path: '/laporan/karyawan/cetak?perusahaan=CMP-002&cari=DEWI', name: 'DEWI LESTARI' },
		{ path: `/pic/kunjungan?cari=${patient.employeeNumber}`, name: patient.name },
		{ path: `/laporan/kunjungan-ihc/cetak?cari=${patient.employeeNumber}`, name: patient.name }
	];
	const mcuPath = '/pic/karyawan/4940?nik=EMP-2001&perusahaan=CMP-002';
	const paths = listPaths.map((item) => item.path);

	// Pembanding: alamat yang sama berisi data untuk PIC perusahaan pemiliknya.
	const [ownMcu, ...ownLists] = await openAs(browser, PIC_DUA, [mcuPath, ...paths]);
	expect(ownMcu?.status).toBe(200);
	await Promise.all(
		ownLists.map(({ page }, index) =>
			expect(page.getByRole('row').filter({ hasText: listPaths[index]?.name })).toHaveCount(1)
		)
	);

	const [mcu, mcuWithoutCompany, ...lists] = await openAs(browser, PIC_SATU, [
		mcuPath,
		'/pic/karyawan/4940?nik=EMP-2001',
		...paths
	]);
	expect([mcu?.status, mcuWithoutCompany?.status]).toEqual([404, 404]);
	expect(lists.map((item) => item.status)).toEqual(paths.map(() => 200));
	const contents = await Promise.all(lists.map(({ page }) => page.locator('body').innerText()));
	contents.forEach((content, index) => expect(content).not.toContain(listPaths[index]?.name));
});

test('PIC ditolak di semua halaman selain miliknya', async ({ page }) => {
	await login(page, PIC_SATU);
	const paths = [
		'/admin/audit',
		'/admin/ihc',
		'/admin/pengguna',
		'/admin/pengguna/baru',
		'/kunjungan',
		'/kunjungan/baru',
		'/kunjungan/baru/cari?cari=BUDI',
		'/kunjungan/follow-up',
		'/kunjungan/pasien/1',
		'/kunjungan/riwayat',
		'/kunjungan/KJ-1',
		'/kunjungan/KJ-1/surat/SS-1',
		'/obat',
		'/obat/1',
		'/obat/1/foto',
		'/obat/baru',
		'/obat/satuan',
		'/stok',
		'/stok/kedaluwarsa',
		'/stok/menipis',
		'/stok/pemasok',
		'/stok/penerimaan',
		'/stok/penerimaan/baru',
		'/stok/penerimaan/PB-1',
		'/stok/penyesuaian',
		'/stok/permintaan',
		'/stok/permintaan/baru',
		'/stok/permintaan/PS-1',
		'/stok/permintaan/PS-1/surat-jalan',
		'/stok/retur',
		'/stok/retur/baru',
		'/stok/retur/RT-1',
		'/stok/riwayat',
		'/tindakan',
		'/tindakan/1',
		'/laporan/audit-log/excel',
		'/laporan/kunjungan-pasien/excel?id=1',
		'/laporan/riwayat-kunjungan/excel',
		'/laporan/pengguna/excel',
		'/laporan/stok/excel'
	];
	const responses = await Promise.all(paths.map((path) => page.request.get(path)));
	const allowed = paths.filter((_, index) => responses[index]?.status() !== 403);
	expect(allowed).toEqual([]);
});

test('beranda klinik menampilkan angka ringkas; Admin IHC tanpa tautan ke rekam medis (D-76)', async ({
	browser
}) => {
	const staff = await browser.newPage();
	await login(staff, STAFF_SATU);
	await expect(staff.getByText('Ringkasan IHC')).toBeVisible();
	await expect(staff.getByText('Menunggu dokter')).toBeVisible();
	await expect(staff.getByRole('link', { name: 'Lihat', exact: true })).toHaveCount(4);

	const admin = await browser.newPage();
	await login(admin, ADMIN_SATU);
	await expect(admin.getByText('Kontrol jatuh tempo')).toBeVisible();
	await expect(admin.getByRole('link', { name: 'Lihat', exact: true })).toHaveCount(0);
});
