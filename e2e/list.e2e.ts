import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { login, open } from './session.ts';

// Pengguna contoh dari `pnpm db:seed` lebih dari 5, jadi daftarnya selalu punya dua halaman atau lebih.
const USERS = '/admin/pengguna?tampil=5';

async function openUsers(page: Page, path: string) {
	await login(page, 'superadmin@ihc.test');
	await open(page, path);
}

const numbers = (page: Page) => page.getByRole('row').locator('td:first-child');

test('halaman dipilih lewat nomor dan jumlah baris lewat pilihan', async ({ page }) => {
	await openUsers(page, USERS);
	await expect(numbers(page)).toHaveText(['1', '2', '3', '4', '5']);
	await expect(page.getByText(/halaman \d+ dari/i)).toHaveCount(0);

	const pages = page.getByRole('navigation', { name: 'Halaman' });
	await expect(pages.getByRole('link', { name: '1', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await pages.getByRole('link', { name: 'Halaman berikutnya' }).click();
	await expect(page).toHaveURL(/halaman=2/);
	await expect(numbers(page).first()).toHaveText('6');

	await page.getByLabel('Baris per halaman').click();
	await page.getByRole('option', { name: '20' }).click();
	await expect(page).toHaveURL(/tampil=20/);
	await expect(page).not.toHaveURL(/halaman=/);
	await expect(numbers(page).first()).toHaveText('1');
});

test('kolom No. bisa diurutkan turun', async ({ page }) => {
	await openUsers(page, USERS);
	const first = await page.getByRole('row').nth(1).getByRole('cell').nth(2).innerText();

	await page.getByRole('link', { name: 'No.' }).click();
	await expect(page).toHaveURL(/urut=no&arah=turun/);
	await expect(numbers(page).first()).not.toHaveText('1');
	await page.goto(`${page.url()}&halaman=999`);
	await expect(numbers(page).last()).toHaveText('1');
	await expect(page.getByRole('row').last().getByRole('cell').nth(2)).toHaveText(first);
});

test('ikon filter menyaring daftar dan bisa dihapus', async ({ page }) => {
	await login(page, 'farmasi.cam@ihc.test');
	await open(page, '/obat?tampil=5');

	await page.getByRole('button', { name: 'Filter' }).click();
	await page.getByLabel('Jenis').click();
	await page.getByRole('option', { name: 'BHP' }).click();
	await page.getByLabel(/^Kode, nama/).fill('BHP-001');
	await page.getByRole('button', { name: 'Terapkan' }).click();
	await expect(page).toHaveURL(/jenis=/);
	await expect(page).toHaveURL(/tampil=5/);
	await expect(numbers(page)).toHaveText(['1']);

	await page.getByRole('button', { name: 'Filter, 2 aktif' }).click();
	await page.getByRole('link', { name: 'Hapus filter' }).click();
	await expect(page).toHaveURL(/\/obat\?tampil=5$/);
});

test('kolom tanggal menyaring dan mengurutkan dari kepala tabel', async ({ page }) => {
	await openUsers(page, '/admin/audit');

	await page.getByRole('button', { name: 'Waktu' }).click();
	await page.getByRole('link', { name: 'Terlama dulu' }).click();
	await expect(page).toHaveURL(/urut=tanggal&arah=naik/);
	await expect(page.getByRole('columnheader', { name: 'Waktu' })).toHaveAttribute(
		'aria-sort',
		'ascending'
	);

	await page.getByRole('button', { name: 'Waktu' }).click();
	await page.getByLabel('Sampai tanggal').fill('2000-01-01');
	await page.getByRole('button', { name: 'Terapkan' }).click();
	await expect(page.getByText('Tidak ada yang cocok')).toBeVisible();
	await page.getByRole('link', { name: 'Hapus filter' }).click();
	await expect(numbers(page).first()).toHaveText('1');
});

async function applyFilter(page: Page, choose: (page: Page) => Promise<void>) {
	await page.getByRole('button', { name: 'Filter' }).click();
	await choose(page);
	await page.getByRole('button', { name: 'Terapkan' }).click();
}

async function pick(page: Page, label: string, option: string) {
	await page.getByLabel(label, { exact: true }).click();
	await page.getByRole('option', { name: option, exact: true }).click();
}

test('antrean disaring per triase dan status, riwayat per hasil', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	await open(page, '/kunjungan');
	await applyFilter(page, async () => {
		await pick(page, 'Triase', 'Merah (gawat)');
		await pick(page, 'Status', 'Menunggu dokter');
	});
	await expect(page).toHaveURL(/triase=RED/);
	await expect(page).toHaveURL(/status=WAITING_DOCTOR/);
	await expect(page.getByRole('button', { name: 'Filter, 2 aktif' })).toBeVisible();

	await open(page, '/kunjungan/riwayat');
	await applyFilter(page, () => pick(page, 'Hasil', 'Pulang'));
	await expect(page).toHaveURL(/hasil=DISCHARGED/);
	const outcomes = page.locator('tbody tr td:nth-child(7)');
	for (const outcome of await outcomes.allInnerTexts()) expect(outcome).toContain('Pulang');
});

test('stok disaring per kondisi dan saldo kurang dari angka tertentu', async ({ page }) => {
	await login(page, 'farmasi.cam@ihc.test');
	await open(page, '/stok');
	await applyFilter(page, async () => {
		await pick(page, 'Kondisi stok', 'Habis');
		await page.getByLabel('Saldo kurang dari (satuan dasar)').fill('1');
	});
	await expect(page).toHaveURL(/kondisi=habis/);
	await expect(page).toHaveURL(/kurang=1/);
	const balances = page.locator('tbody tr td:nth-child(4)');
	for (const balance of await balances.allInnerTexts()) expect(balance).toMatch(/^0 /);
});

test('permintaan stok: IHC dipilih lewat filter, Excel dan PDF berisi baris yang tampil (D-81)', async ({
	page
}) => {
	await login(page, 'farmasi.cam@ihc.test');
	// Terlama di depan, supaya permintaan baru dari test lain tidak menggeser baris yang dibandingkan.
	await open(page, '/stok/permintaan?tampil=5&arah=turun');
	await applyFilter(page, () => pick(page, 'IHC', 'IHC Contoh Satu'));
	await expect(page).toHaveURL(/ihc=CMP-001/);
	const shown = await page.locator('tbody tr td:nth-child(2)').allInnerTexts();
	expect(shown.length).toBeGreaterThan(0);
	for (const number of shown) expect(number).toMatch(/^PS-CMP-001-/);

	const main = page.getByRole('main');
	const download = page.waitForEvent('download');
	await main.getByRole('link', { name: 'Excel' }).click();
	const file = await download;
	expect(file.suggestedFilename()).toMatch(/^permintaan-stok-\d{4}-\d{2}-\d{2}\.xlsx$/);
	// File .xlsx adalah arsip zip.
	expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe('PK');

	// Dialog cetak diganti penanda, supaya test tidak menunggu dialog browser.
	await page.evaluate(() => {
		window.print = () => document.body.setAttribute('data-printed', 'true');
	});
	// Tombol PDF di judul halaman ada sebelum tombol PDF surat jalan di tiap baris.
	await main.getByRole('link', { name: 'PDF' }).first().click();
	await expect(page).toHaveURL(/\/laporan\/permintaan-stok\/cetak\?.*ihc=CMP-001/);
	await expect(page.locator('body')).toHaveAttribute('data-printed', 'true');
	await expect(page.getByText('IHC Contoh Satu', { exact: true }).first()).toBeVisible();
	await expect(page.locator('tbody tr td:nth-child(2)')).toHaveText(shown);

	await main.getByRole('link', { name: 'Permintaan Stok' }).click();
	await page.getByLabel('Baris per halaman').click();
	await page.getByRole('option', { name: 'Semua' }).click();
	await expect(page).toHaveURL(/tampil=semua/);
	await expect(page.getByLabel('Baris per halaman')).toHaveText('Semua');
	expect(await page.locator('tbody tr').count()).toBeGreaterThanOrEqual(shown.length);
});

test('riwayat kunjungan: pilihan "Semua", lalu Excel dan PDF memuat semua baris (D-81)', async ({
	page
}) => {
	await login(page, 'perawat.satu@ihc.test');
	await open(page, '/kunjungan/riwayat');
	await page.getByLabel('Baris per halaman').click();
	await page.getByRole('option', { name: 'Semua' }).click();
	await expect(page).toHaveURL(/tampil=semua/);
	const shown = await page.locator('tbody tr').count();
	expect(shown).toBeGreaterThan(10);

	const main = page.getByRole('main');
	const download = page.waitForEvent('download');
	await main.getByRole('link', { name: 'Excel' }).click();
	expect((await download).suggestedFilename()).toMatch(
		/^riwayat-kunjungan-\d{4}-\d{2}-\d{2}\.xlsx$/
	);

	await page.evaluate(() => {
		window.print = () => document.body.setAttribute('data-printed', 'true');
	});
	await main.getByRole('link', { name: 'PDF' }).click();
	await expect(page).toHaveURL(/\/laporan\/riwayat-kunjungan\/cetak\?tampil=semua/);
	await expect(page.locator('body')).toHaveAttribute('data-printed', 'true');
	await expect(page.getByText('Semua baris', { exact: true })).toBeVisible();
	await expect(page.locator('tbody tr')).toHaveCount(shown);
});

// Setiap daftar punya laporan; dibuka dengan akun yang berhak melihat daftarnya.
const REPORTS: [name: string, email: string, title: string][] = [
	['kunjungan', 'perawat.satu@ihc.test', 'Kunjungan'],
	['riwayat-kunjungan', 'perawat.satu@ihc.test', 'Riwayat Kunjungan'],
	['jadwal-kontrol', 'perawat.satu@ihc.test', 'Jadwal Kontrol'],
	['karyawan', 'pic.satu@ihc.test', 'Karyawan'],
	['kunjungan-ihc', 'pic.satu@ihc.test', 'Kunjungan IHC'],
	['obat-bhp', 'farmasi.cam@ihc.test', 'Obat dan BHP'],
	['satuan', 'farmasi.cam@ihc.test', 'Satuan'],
	['tindakan', 'admin.satu@ihc.test', 'Tindakan'],
	['stok', 'perawat.satu@ihc.test', 'Stok'],
	['stok-menipis', 'farmasi.cam@ihc.test', 'Stok Menipis'],
	['stok-kedaluwarsa', 'farmasi.cam@ihc.test', 'Stok Kedaluwarsa'],
	['riwayat-stok', 'farmasi.cam@ihc.test', 'Riwayat Stok'],
	['pemasok', 'farmasi.cam@ihc.test', 'Pemasok'],
	['penerimaan-barang', 'farmasi.cam@ihc.test', 'Penerimaan Barang'],
	['permintaan-stok', 'perawat.satu@ihc.test', 'Permintaan Stok'],
	['retur-stok', 'perawat.satu@ihc.test', 'Retur Stok'],
	['pengguna', 'admin.satu@ihc.test', 'Pengguna'],
	['ihc', 'superadmin@ihc.test', 'Daftar IHC'],
	['audit-log', 'superadmin@ihc.test', 'Audit Log']
];

for (const [name, email, title] of REPORTS) {
	test(`laporan ${name}: Excel dan PDF bisa dibuka (D-81)`, async ({ page }) => {
		await login(page, email);
		const excel = await page.request.get(`/laporan/${name}/excel`);
		expect(excel.status()).toBe(200);
		expect(excel.headers()['content-disposition']).toContain(`filename="${name}-`);
		// File .xlsx adalah arsip zip.
		expect((await excel.body()).subarray(0, 2).toString()).toBe('PK');

		await page.addInitScript(() => {
			window.print = () => document.body.setAttribute('data-printed', 'true');
		});
		await page.goto(`/laporan/${name}/cetak`);
		await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible();
		await expect(page.locator('body')).toHaveAttribute('data-printed', 'true');
	});
}

// Tombol di kepala tabel halaman detail membawa id pemiliknya; cetakan kembali ke halaman itu.
async function checkDetailReport(
	page: Page,
	table: Locator,
	{ name, title, owner }: { name: string; title: string; owner: string }
) {
	const detailPath = new URL(page.url()).pathname;
	const id = detailPath.split('/').at(-1) ?? '';
	// Link dari resolve() bisa relatif, jadi dibandingkan setelah diubah ke URL lengkap.
	const urlOf = async (link: Locator) =>
		new URL((await link.getAttribute('href')) ?? '', page.url());
	const excelUrl = await urlOf(table.getByRole('link', { name: 'Excel' }));
	expect(excelUrl.pathname).toBe(`/laporan/${name}/excel`);
	expect(excelUrl.searchParams.get('id')).toBe(id);
	const excel = await page.request.get(excelUrl.href);
	expect(excel.status()).toBe(200);
	expect(excel.headers()['content-disposition']).toContain(`filename="${name}-`);

	await page.addInitScript(() => {
		window.print = () => document.body.setAttribute('data-printed', 'true');
	});
	await table.getByRole('link', { name: 'PDF' }).click();
	await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible();
	await expect(page.getByText(owner, { exact: false }).first()).toBeVisible();
	const back = await urlOf(page.getByRole('link', { name: title }));
	expect(back.pathname).toBe(detailPath);
	expect(back.searchParams.has('id')).toBe(false);
}

// Riwayat kunjungan di halaman pasien diuji di visit.e2e.ts, karena butuh pasien yang masih di IHC itu.
test('tabel di halaman detail obat dan tindakan punya Excel dan PDF (D-81)', async ({ page }) => {
	await login(page, 'farmasi.cam@ihc.test');
	await open(page, '/obat?cari=Paracetamol');
	await page.getByRole('row').nth(1).getByRole('link', { name: 'Lihat' }).click();
	await expect(page).toHaveURL(/\/obat\/\d+$/);
	await page.waitForLoadState('networkidle');
	const itemName = 'Paracetamol 500 mg';
	const card = (title: string) => page.locator('[data-slot="card"]').filter({ hasText: title });

	await checkDetailReport(page, card('Stok minimum per lokasi'), {
		name: 'stok-minimum-obat',
		title: 'Stok Minimum per Lokasi',
		owner: itemName
	});
	await page.getByRole('link', { name: 'Stok Minimum per Lokasi' }).click();
	await expect(page).toHaveURL(/\/obat\/\d+$/);
	await page.waitForLoadState('networkidle');
	await checkDetailReport(page, card('Harga per perusahaan'), {
		name: 'harga-obat',
		title: 'Harga per Perusahaan',
		owner: itemName
	});

	await open(page, '/tindakan?cari=Jahit%20luka');
	await page.getByRole('row').nth(1).getByRole('link', { name: 'Harga' }).click();
	await expect(page).toHaveURL(/\/tindakan\/\d+$/);
	await page.waitForLoadState('networkidle');
	await checkDetailReport(page, card('Harga per perusahaan'), {
		name: 'harga-tindakan',
		title: 'Harga per Perusahaan',
		owner: 'Jahit luka'
	});
});

test('laporan ikut hak akses daftarnya, dan nama laporan lain tidak ada', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	expect((await page.request.get('/laporan/audit-log/excel')).status()).toBe(403);
	expect((await page.request.get('/laporan/rekam-medis/excel')).status()).toBe(404);
	// Pemilik tabel detail yang tidak valid dijawab seperti data yang tidak ada.
	expect((await page.request.get('/laporan/kunjungan-pasien/excel?id=abc')).status()).toBe(404);
});
