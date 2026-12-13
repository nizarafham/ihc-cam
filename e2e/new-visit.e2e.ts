import { expect, test } from '@playwright/test';
import { login, open } from './session.ts';

test.beforeEach(async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	await open(page, '/kunjungan/baru');
});

test('mengetik menampilkan dropdown pasien, dengan satu panggilan server per pencarian', async ({
	page
}) => {
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	const search = page.getByLabel('NIK atau nama');

	await search.pressSequentially('zzz tidak ada', { delay: 30 });
	await expect(page.getByText('Tidak ada data pasien dengan “zzz tidak ada”.')).toBeVisible();
	expect(requests).toHaveLength(1);

	// Dropdown tertutup saat isian dikosongkan, tanpa memanggil server.
	await search.fill('');
	await expect(page.getByText('Tidak ada data pasien')).toHaveCount(0);

	// Pasien yang dipilih tampil di bawah beserta tombol untuk memulai kunjungannya.
	await search.fill('pasien');
	await page.getByRole('option').first().click();
	await expect(page.getByRole('option')).toHaveCount(0);
	const start = page.getByRole('button', { name: 'Mulai kunjungan' });
	await expect(start).toBeVisible();
	expect(requests).toHaveLength(2);

	// Mengetik lagi menghapus pilihan lama, supaya kunjungan tidak dimulai untuk orang yang salah.
	await search.fill('x');
	await expect(start).toHaveCount(0);
});

test('nama pasien otomatis huruf besar, email tanpa spasi dan huruf besar', async ({ page }) => {
	const name = page.getByLabel('Nama', { exact: true });
	await name.pressSequentially('budi santoso');
	await expect(name).toHaveValue('BUDI SANTOSO');

	// Menyisipkan huruf di tengah tidak memindahkan kursor ke ujung.
	await name.press('Home');
	await name.pressSequentially('pak ');
	await expect(name).toHaveValue('PAK BUDI SANTOSO');

	const email = page.getByLabel('Email');
	await email.pressSequentially('Budi Santoso @Contoh.Test ');
	await expect(email).toHaveValue('budisantoso@contoh.test');
	await email.press('Home');
	await email.pressSequentially('A B');
	await expect(email).toHaveValue('abbudisantoso@contoh.test');
});

test('role tanpa akses kunjungan ditolak mencari pasien (AC-35)', async ({ browser }) => {
	const pic = await browser.newPage();
	await login(pic, 'pic.satu@ihc.test');
	expect((await pic.goto('/kunjungan/baru/cari?cari=pasien'))?.status()).toBe(403);
	await pic.close();
});
