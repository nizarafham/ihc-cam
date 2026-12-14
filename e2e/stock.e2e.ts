import { expect, test, type Page } from '@playwright/test';
import { dummyMedication, dummyPhone } from './dummy.ts';
import { confirm, login, notice, open } from './session.ts';

const PHARMACIST = 'farmasi.cam@ihc.test';
const CLINIC_STAFF = 'perawat.satu@ihc.test';
const ITEM = { code: 'BHP-001', name: 'Kasa steril' };

// Test berikutnya memakai permintaan dan penerimaan yang dibuat test pertama.
test.describe.configure({ mode: 'serial' });

let receiptPath = '';
let requestPath = '';

// Lokasi pertama yang terlihat: gudang CAM untuk Farmasi CAM, klinik sendiri untuk Dokter/Perawat.
async function readStock(page: Page, code: string): Promise<number> {
	await page.goto(`/stok?cari=${code}`);
	await expect(page.getByRole('heading', { name: 'Stok', exact: true })).toBeVisible();
	const row = page.getByRole('row').filter({ hasText: code });
	if ((await row.count()) === 0) return 0;
	const saldo = await row.getByRole('cell').nth(3).locator('p').first().innerText();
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
	await login(nurse, CLINIC_STAFF);
	const warehouseBefore = await readStock(pharmacist, ITEM.code);
	const clinicBefore = await readStock(nurse, ITEM.code);

	// 2 box x 10 pcs masuk gudang.
	await open(pharmacist, '/stok/penerimaan/baru');
	await pharmacist.getByLabel('Pemasok', { exact: true }).click();
	await pharmacist.getByRole('option', { name: 'PT PEMASOK CONTOH' }).click();
	await pickItem(pharmacist, ITEM.code);
	await pharmacist.getByLabel('Jumlah', { exact: true }).fill('2');
	await pharmacist.getByLabel('Satuan', { exact: true }).click();
	await pharmacist.getByRole('option', { name: /^box/ }).click();
	await pharmacist.getByRole('button', { name: 'Simpan penerimaan' }).click();
	await confirm(pharmacist, 'Simpan penerimaan');
	await expect(
		pharmacist.getByRole('heading', { name: /^Penerimaan PN-CAM-\d{8}-\d{4,}$/ })
	).toBeVisible();
	receiptPath = new URL(pharmacist.url()).pathname;
	expect(await readStock(pharmacist, ITEM.code)).toBe(warehouseBefore + 20);

	await open(nurse, '/stok/permintaan/baru');
	await pickItem(nurse, ITEM.code);
	await nurse.getByLabel('Jumlah', { exact: true }).fill('15');
	await nurse.getByRole('button', { name: 'Ajukan permintaan' }).click();
	await confirm(nurse, 'Ajukan');
	await expect(
		nurse.getByRole('heading', { name: /^Permintaan PS-CMP-001-\d{8}-\d{4,} / })
	).toBeVisible();
	requestPath = new URL(nurse.url()).pathname;

	// Disetujui sebagian tanpa alasan ditolak dan status tetap Diajukan.
	await open(pharmacist, requestPath);
	await pharmacist.getByLabel(`Jumlah disetujui ${ITEM.name}`).fill('10');
	await pharmacist.getByRole('button', { name: 'Setujui' }).click();
	await confirm(pharmacist, 'Setujui');
	await expect(pharmacist.getByText('Alasan wajib diisi jika permintaan ditolak')).toBeVisible();
	await expect(pharmacist.getByRole('heading', { name: /Diajukan$/ })).toBeVisible();

	await pharmacist.getByLabel(/^Alasan/).fill('Stok gudang dibagi ke IHC lain');
	await pharmacist.getByRole('button', { name: 'Setujui' }).click();
	await confirm(pharmacist, 'Setujui');
	await expect(pharmacist.getByRole('heading', { name: /Disetujui$/ })).toBeVisible();

	// Usulan FEFO sudah 10 dari satu-satunya batch, jadi langsung dikirim tanpa alasan.
	await pharmacist.getByRole('button', { name: 'Kirim ke IHC' }).click();
	await confirm(pharmacist, 'Kirim');
	await expect(pharmacist.getByRole('heading', { name: /Dikirim$/ })).toBeVisible();

	await open(nurse, requestPath);
	await nurse.getByLabel(`Jumlah diterima ${ITEM.name}`).fill('8');
	await nurse.getByRole('button', { name: 'Konfirmasi terima' }).click();
	await confirm(nurse, 'Konfirmasi terima');
	await expect(nurse.getByRole('heading', { name: /Diterima$/ })).toBeVisible();
	const row = nurse.getByRole('row').filter({ hasText: ITEM.code });
	await expect(row.getByRole('cell').last()).toHaveText('2 pcs');
	// Harga Kasa steril untuk PT CONTOH SATU dari seed: Rp2.500 per pcs (D-72).
	const total = nurse.getByRole('row').filter({ hasText: 'Total nilai kiriman' });
	await expect(total).toContainText(/Rp\s25\.000/);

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
	await expect(
		page.getByRole('heading', { name: /^Penerimaan PN-CAM-\d{8}-\d{4,}$/ })
	).toBeVisible();

	await page.goto('/stok/permintaan');
	await expect(page.getByRole('link', { name: 'Buat permintaan' })).toHaveCount(0);
	await page.goto(requestPath);
	await expect(page.getByRole('heading', { name: /Diterima$/ })).toBeVisible();
	await expect(
		page.getByRole('button', { name: /^(Setujui|Tolak|Kirim ke IHC|Konfirmasi terima)$/ })
	).toHaveCount(0);
	await page.getByRole('link', { name: 'PDF Surat Jalan' }).click();
	await expect(page.getByRole('heading', { name: 'Surat Jalan' })).toBeVisible();
	await expect(page.getByText(ITEM.name)).toBeVisible();
	await expect(page.getByText(/Rp/)).toHaveCount(0);
});

test('Dokter/Perawat ditolak di stok awal dan penyesuaian (AC-INV-08)', async ({ page }) => {
	await login(page, CLINIC_STAFF);

	const response = await page.goto('/stok/penyesuaian');
	expect(response?.status()).toBe(403);
});

test('klinik lain mendapat 404 untuk permintaan klinik Satu (ERR-17)', async ({ page }) => {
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
	const value = dummyPhone();
	await phone.fill(value);
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Simpan');
	await expect(notice(page, 'success')).toHaveText('Data pemasok disimpan.');
	await expect(dialog).toBeHidden();
	await expect(row).toContainText(value);

	await row.getByRole('button', { name: 'Edit' }).click();
	await expect(phone).toHaveValue(value);
});

test('Farmasi CAM mengatur harga per perusahaan tanpa mengubah harga perusahaan lain (D-72)', async ({
	page
}) => {
	await login(page, PHARMACIST);
	await page.goto('/obat?cari=BHP-002');
	await page
		.getByRole('row')
		.filter({ hasText: 'BHP-002' })
		.getByRole('link', { name: 'Lihat' })
		.click();
	await page.waitForLoadState('networkidle');
	const price = `${1000 + (Date.now() % 1000)}`;
	const dua = page.getByRole('row').filter({ hasText: 'PT CONTOH DUA' });
	const satu = page.getByRole('row').filter({ hasText: 'PT CONTOH SATU' });
	const satuBefore = await satu.getByLabel('Harga PT CONTOH SATU').inputValue();

	await dua.getByLabel('Harga PT CONTOH DUA').fill(price);
	await dua.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Simpan');
	await expect(notice(page, 'success')).toContainText('Harga disimpan.');
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(dua.getByLabel('Harga PT CONTOH DUA')).toHaveValue(price);
	await expect(satu.getByLabel('Harga PT CONTOH SATU')).toHaveValue(satuBefore);
});

test('tabel harga per perusahaan bisa dicari tanpa mengubah tabel stok minimum', async ({
	page
}) => {
	await login(page, PHARMACIST);
	await page.goto('/obat?cari=BHP-002');
	await page
		.getByRole('row')
		.filter({ hasText: 'BHP-002' })
		.getByRole('link', { name: 'Lihat' })
		.click();
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: 'Filter perusahaan' }).click();
	await page.getByLabel('Nama perusahaan atau IHC').fill('DUA');
	await page.getByRole('button', { name: 'Terapkan' }).click();

	await expect(page).toHaveURL(/harga\.cari=DUA/);
	await expect(page.getByLabel('Harga PT CONTOH DUA')).toBeVisible();
	await expect(page.getByLabel('Harga PT CONTOH SATU')).toHaveCount(0);
	await expect(page.getByLabel('Stok minimum Gudang Farmasi CAM')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Filter perusahaan, 1 aktif' })).toBeVisible();
});

test('ikon di samping Batch menjelaskan artinya saat disorot', async ({ page }) => {
	await login(page, PHARMACIST);
	await open(page, '/obat');

	await page.getByRole('button', { name: 'Penjelasan batch' }).hover();
	await expect(page.getByText(/^Ya: stok dipisah per tanggal kedaluwarsa/)).toBeVisible();
});

// Titik acak hampir tidak bisa dikompres PNG, jadi file aslinya pasti jauh di atas 200 KB.
async function noisyPng(page: Page): Promise<Buffer> {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement('canvas');
		canvas.width = 1600;
		canvas.height = 1200;
		const context = canvas.getContext('2d');
		if (!context) throw new Error('Canvas tidak tersedia');
		const image = context.createImageData(canvas.width, canvas.height);
		image.data.forEach((_, index) => {
			image.data[index] = index % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
		});
		context.putImageData(image, 0, 0);
		return canvas.toDataURL('image/png').split(',')[1] ?? '';
	});
	return Buffer.from(base64, 'base64');
}

test('foto obat/BHP dikompres sampai maksimal 200 KB, tampil di daftar, dan bisa diperbesar (D-78)', async ({
	page,
	browser
}) => {
	await login(page, PHARMACIST);
	const { code, name } = dummyMedication();
	await open(page, '/obat/baru');
	await page.getByLabel('Kode').fill(code);
	await page.getByLabel('Nama', { exact: true }).fill(name);
	await page.getByLabel('Satuan dasar').click();
	await page.getByRole('option').first().click();
	await page.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Tambah item');
	await expect(page.getByRole('heading', { name })).toBeVisible();
	await page.waitForLoadState('networkidle');

	const original = await noisyPng(page);
	expect(original.length).toBeGreaterThan(200 * 1024);
	await page.getByRole('button', { name: 'Unggah foto' }).click();
	const dialog = page.getByRole('dialog');
	await dialog
		.getByLabel('Foto')
		.setInputFiles({ name: 'kemasan.png', mimeType: 'image/png', buffer: original });
	const compressed = dialog.getByText(/^Setelah dikompres: \d+ KB$/);
	await expect(compressed).toBeVisible();
	expect(Number((await compressed.innerText()).replace(/\D/g, ''))).toBeLessThanOrEqual(200);
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Simpan');
	// Toast "Item ditambahkan." bisa masih tampil, jadi dicari toast fotonya saja.
	await expect(notice(page, 'success').filter({ hasText: 'Foto disimpan.' })).toBeVisible();

	await page.getByRole('button', { name: `Lihat foto ${name}` }).click();
	const photo = page.getByRole('dialog', { name }).getByRole('img', { name: `Foto ${name}` });
	await expect
		.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
		.toBeGreaterThan(0);
	const src = new URL((await photo.getAttribute('src')) ?? '', page.url()).href;
	const stored = await page.request.get(src);
	expect(stored.headers()['content-type']).toBe('image/jpeg');
	expect((await stored.body()).length).toBeLessThanOrEqual(200 * 1024);

	// Foto juga tampil di daftar Stok, jadi perawat IHC ikut boleh membukanya.
	const nurse = await browser.newPage();
	await login(nurse, CLINIC_STAFF);
	expect((await nurse.request.get(src)).status()).toBe(200);

	// Tunggu hidrasi: klik sebelumnya tidak membuka pop-up.
	await open(page, `/obat?cari=${code}`);
	await page
		.getByRole('row')
		.filter({ hasText: code })
		.getByRole('button', { name: `Lihat foto ${name}` })
		.click();
	await expect(
		page.getByRole('dialog', { name }).getByRole('img', { name: `Foto ${name}` })
	).toBeVisible();
});
