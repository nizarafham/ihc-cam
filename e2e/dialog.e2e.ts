import { expect, test } from '@playwright/test';
import { confirm, login, notice, open } from './session.ts';

test('form tambah tampil sebagai pop-up, dan baru tersimpan setelah disetujui', async ({
	page
}) => {
	await login(page, 'farmasi.cam@ihc.test');
	await open(page, '/obat/satuan');
	await expect(page.getByLabel('Nama satuan')).toHaveCount(0);

	await page.getByRole('button', { name: 'Tambah Satuan' }).click();
	const dialog = page.getByRole('dialog');

	// Isian yang belum benar langsung ditolak tanpa ditanya dulu.
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await expect(dialog.getByText('Nama satuan wajib diisi.')).toBeVisible();
	await expect(notice(page, 'error')).toHaveText('Belum tersimpan. Periksa lagi isian Anda.');
	await expect(page.getByRole('alertdialog')).toHaveCount(0);

	// Batal di konfirmasi: tidak ada yang dikirim dan isian tetap ada.
	const posts: string[] = [];
	page.on('request', (request) => {
		if (request.method() === 'POST') posts.push(request.url());
	});
	await dialog.getByLabel('Nama satuan').fill('tablet');
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Batal');
	await expect(dialog.getByLabel('Nama satuan')).toHaveValue('tablet');
	expect(posts).toEqual([]);

	// Satuan ini sudah ada, jadi ditolak server: pemberitahuan merah dan pop-up tetap terbuka.
	await dialog.getByRole('button', { name: 'Simpan' }).click();
	await confirm(page, 'Tambah');
	await expect(notice(page, 'error').filter({ hasText: 'sudah ada' })).toBeVisible();
	await expect(dialog).toBeVisible();
	expect(posts).toHaveLength(1);
});

test('menonaktifkan dan mengaktifkan lagi memberi pemberitahuan berhasil', async ({ page }) => {
	await login(page, 'farmasi.cam@ihc.test');
	await open(page, '/obat/satuan?tampil=20');
	const row = page.getByRole('row').filter({ hasText: 'ampul' });

	await row.getByRole('button', { name: 'Nonaktifkan' }).click();
	await confirm(page, 'Nonaktifkan');
	await expect(notice(page, 'success')).toHaveText('Satuan dinonaktifkan.');
	// Tanpa `exact`, "Nonaktifkan" ikut cocok dan bisa terklik sebelum tabelnya berubah.
	await row.getByRole('button', { name: 'Aktifkan', exact: true }).click();
	await confirm(page, 'Aktifkan');
	await expect(notice(page, 'success').filter({ hasText: 'Satuan diaktifkan.' })).toBeVisible();
});

test('tabel yang lebar menggulung sendiri, halaman tidak ikut bergeser', async ({ page }) => {
	await page.setViewportSize({ width: 800, height: 700 });
	await login(page, 'superadmin@ihc.test');
	await open(page, '/admin/audit');

	const table = page.locator('[data-slot="table-container"]');
	expect(await table.evaluate((box) => box.scrollWidth - box.clientWidth)).toBeGreaterThan(0);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
	).toBeLessThanOrEqual(0);
});
