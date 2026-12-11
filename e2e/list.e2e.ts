import { expect, test, type Page } from '@playwright/test';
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
