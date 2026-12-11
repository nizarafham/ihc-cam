import { expect, test, type Page } from '@playwright/test';
import { confirm, login, notice, open } from './session.ts';

const PHARMACIST = 'farmasi.cam@ihc.test';
const NURSE_SATU = 'perawat.satu@ihc.test';
const ITEM = { code: 'BHP-001', name: 'Kasa steril' };

// Test berikutnya memakai permintaan dan penerimaan yang dibuat test pertama.
test.describe.configure({ mode: 'serial' });

let receiptPath = '';
let requestPath = '';

// Lokasi pertama yang terlihat: gudang CAM untuk Farmasi CAM, klinik sendiri untuk perawat.
async function readStock(page: Page, code: string): Promise<number> {
	await page.goto(`/stok?cari=${code}`);
	await expect(page.getByRole('heading', { name: 'Stok', exact: true })).toBeVisible();
	const row = page.getByRole('row').filter({ hasText: code });
	if ((await row.count()) === 0) return 0;
	const saldo = await row.getByRole('cell').nth(2).locator('p').first().innerText();
	return Number(saldo.replace(/\D/g, ''));
}

async function pickItem(page: Page, code: string) {
	await page.getByLabel('Item', { exact: true }).click();
	await page.getByPlaceholder('Cari kode atau nama').fill(code);
	await page.getByRole('option', { name: new RegExp(code) }).click();
}

test('terima barang, setujui sebagian, kirim, lalu terima kurang (AC-INV-03, AC-INV-10, AC-INV-11)', async ({
	browser
}) => {
	const pharmacist = await browser.newPage();
	const nurse = await browser.newPage();
	await login(pharmacist, PHARMACIST);
	await login(nurse, NURSE_SATU);
	const warehouseBefore = await readStock(pharmacist, ITEM.code);
	const clinicBefore = await readStock(nurse, ITEM.code);

	// 2 box x 10 pcs masuk gudang.
	await open(pharmacist, '/stok/penerimaan/baru');
	await pharmacist.getByLabel('Pemasok', { exact: true }).click();
	await pharmacist.getByRole('option', { name: 'PT PEMASOK CONTOH' }).click();
	await pharmacist.getByLabel('Nomor faktur pemasok').fill(`FKT-E2E-${Date.now()}`);
	await pickItem(pharmacist, ITEM.code);
	await pharmacist.getByLabel('Jumlah', { exact: true }).fill('2');
	await pharmacist.getByLabel('Satuan', { exact: true }).click();
	await pharmacist.getByRole('option', { name: /^box/ }).click();
	await pharmacist.getByLabel('Harga beli per satuan').fill('25000');
	await pharmacist.getByRole('button', { name: 'Simpan penerimaan' }).click();
	await confirm(pharmacist, 'Simpan penerimaan');
	await expect(pharmacist.getByRole('heading', { name: /^Faktur FKT-E2E-/ })).toBeVisible();
	receiptPath = new URL(pharmacist.url()).pathname;
	expect(await readStock(pharmacist, ITEM.code)).toBe(warehouseBefore + 20);

	await open(nurse, '/stok/permintaan/baru');
	await pickItem(nurse, ITEM.code);
	await nurse.getByLabel('Jumlah', { exact: true }).fill('15');
	await nurse.getByRole('button', { name: 'Ajukan permintaan' }).click();
	await confirm(nurse, 'Ajukan');
	await expect(nurse.getByRole('heading', { name: /^Permintaan #\d+/ })).toBeVisible();
	requestPath = new URL(nurse.url()).pathname;

	// Disetujui sebagian tanpa alasan ditolak dan status tetap Diajukan.
	await open(pharmacist, requestPath);
	await pharmacist.getByLabel(`Jumlah disetujui ${ITEM.name}`).fill('10');
	await pharmacist.getByRole('button', { name: 'Setujui' }).click();
	await confirm(pharmacist, 'Setujui');
	await expect(pharmacist.getByText('Alasan wajib diisi jika permintaan ditolak')).toBeVisible();
	await expect(pharmacist.getByRole('heading', { name: /Diajukan$/ })).toBeVisible();

	await pharmacist.getByLabel(/^Alasan/).fill('Stok gudang dibagi ke klinik lain');
	await pharmacist.getByRole('button', { name: 'Setujui' }).click();
	await confirm(pharmacist, 'Setujui');
	await expect(pharmacist.getByRole('heading', { name: /Disetujui$/ })).toBeVisible();

	// Usulan FEFO sudah 10 dari satu-satunya batch, jadi langsung dikirim tanpa alasan.
	await pharmacist.getByRole('button', { name: 'Kirim ke klinik' }).click();
	await confirm(pharmacist, 'Kirim');
	await expect(pharmacist.getByRole('heading', { name: /Dikirim$/ })).toBeVisible();

	await open(nurse, requestPath);
	await nurse.getByLabel(`Jumlah diterima ${ITEM.name}`).fill('8');
	await nurse.getByRole('button', { name: 'Konfirmasi terima' }).click();
	await confirm(nurse, 'Konfirmasi terima');
	await expect(nurse.getByRole('heading', { name: /Diterima$/ })).toBeVisible();
	const row = nurse.getByRole('row').filter({ hasText: ITEM.code });
	await expect(row.getByRole('cell').last()).toHaveText('2 pcs');

	expect(await readStock(pharmacist, ITEM.code)).toBe(warehouseBefore + 20 - 10);
	expect(await readStock(nurse, ITEM.code)).toBe(clinicBefore + 8);
});

test('Purchasing melihat penerimaan dan surat jalan tanpa tombol aksi (D-49, D-50)', async ({
	page
}) => {
	await login(page, 'purchasing@ihc.test');

	await page.goto('/stok/penerimaan');
	await expect(page.getByRole('heading', { name: 'Penerimaan barang' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Catat penerimaan' })).toHaveCount(0);
	await page.goto(receiptPath);
	await expect(page.getByRole('heading', { name: /^Faktur FKT-E2E-/ })).toBeVisible();

	await page.goto('/stok/permintaan');
	await expect(page.getByRole('link', { name: 'Buat permintaan' })).toHaveCount(0);
	await page.goto(requestPath);
	await expect(page.getByRole('heading', { name: /Diterima$/ })).toBeVisible();
	await expect(
		page.getByRole('button', { name: /^(Setujui|Tolak|Kirim ke klinik|Konfirmasi terima)$/ })
	).toHaveCount(0);
	await page.getByRole('link', { name: 'PDF Surat Jalan' }).click();
	await expect(page.getByRole('heading', { name: 'Surat Jalan' })).toBeVisible();
	await expect(page.getByText(ITEM.name)).toBeVisible();
	await expect(page.getByText(/Rp/)).toHaveCount(0);
});

test('Dokter IHC ditolak di stok awal dan penyesuaian (AC-INV-08)', async ({ page }) => {
	await login(page, 'dokter.satu@ihc.test');

	const response = await page.goto('/stok/penyesuaian');
	expect(response?.status()).toBe(403);
});

test('perawat klinik lain mendapat 404 untuk permintaan klinik Satu (ERR-17)', async ({ page }) => {
	await login(page, 'perawat.dua@ihc.test');

	const response = await page.goto(requestPath);
	expect(response?.status()).toBe(404);
});

test('form edit menampilkan nilai baru setelah disimpan, bukan nilai lama', async ({ page }) => {
	await login(page, PHARMACIST);
	await open(page, '/stok/pemasok?tampil=20');
	const row = page.getByRole('row').filter({ hasText: 'PT PEMASOK CONTOH' });
	await row.getByRole('button', { name: 'Edit' }).click();
	const dialog = page.getByRole('dialog');
	const phone = page.getByLabel('Telepon');
	const value = `021-${Date.now()}`;
	await phone.fill(value);
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Simpan');
	await expect(notice(page, 'success')).toHaveText('Data pemasok disimpan.');
	await expect(dialog).toBeHidden();
	await expect(row).toContainText(value);

	await row.getByRole('button', { name: 'Edit' }).click();
	await expect(phone).toHaveValue(value);
});
