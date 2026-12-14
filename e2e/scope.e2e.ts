import { expect, test } from '@playwright/test';
import { login, openUser } from './session.ts';

const USER_SATU = 'perawat.satu@ihc.test';
const USER_DUA = 'perawat.dua@ihc.test';

let userSatuPath = '';
let userDuaPath = '';

test.beforeAll(async ({ browser }) => {
	const page = await browser.newPage();
	await login(page, 'superadmin@ihc.test');
	userSatuPath = await openUser(page, USER_SATU);
	userDuaPath = await openUser(page, USER_DUA);
	await page.close();
});

test('Admin IHC hanya melihat pengguna perusahaannya (AC-28)', async ({ page }) => {
	await login(page, 'admin.satu@ihc.test');

	await page.goto(`/admin/pengguna?cari=${encodeURIComponent(USER_DUA)}`);
	await expect(page.getByText('Tidak ada yang cocok')).toBeVisible();

	await page.goto(`/admin/pengguna?cari=${encodeURIComponent(USER_SATU)}`);
	await expect(page.getByRole('row').filter({ hasText: USER_SATU })).toBeVisible();
});

test('URL langsung ke pengguna perusahaan lain memberi 404 (AC-28, AC-35)', async ({ page }) => {
	await login(page, 'admin.satu@ihc.test');

	const response = await page.goto(userDuaPath);
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('img', { name: /Halaman tidak ditemukan/ })).toBeVisible();
	await expect(page.getByText(USER_DUA)).toHaveCount(0);
});

test('scope dari role lain milik user yang sama tidak dihitung (D-40)', async ({ page }) => {
	// dokter.ganda: Dokter/Perawat di perusahaan Satu, Admin IHC di perusahaan Dua.
	await login(page, 'dokter.ganda@ihc.test');

	const own = await page.goto(userDuaPath);
	expect(own?.status()).toBe(200);
	await expect(page.getByText(USER_DUA)).toBeVisible();

	const other = await page.goto(userSatuPath);
	expect(other?.status()).toBe(404);
});

test('halaman khusus Superadmin menolak Admin IHC', async ({ page }) => {
	await login(page, 'admin.satu@ihc.test');

	const clinics = await page.goto('/admin/ihc');
	expect(clinics?.status()).toBe(403);
	const audit = await page.goto('/admin/audit');
	expect(audit?.status()).toBe(403);
});
