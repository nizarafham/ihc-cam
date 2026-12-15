import { expect, type Page } from '@playwright/test';

export const SEED_PASSWORD = process.env.SEED_PASSWORD ?? '';

export async function submitLogin(page: Page, email: string, password = SEED_PASSWORD) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Masuk' }).click();
}

export async function login(page: Page, email: string) {
	await submitLogin(page, email);
	await expect(page.getByRole('heading', { name: /^Selamat datang/ })).toBeVisible();
}

// Mengisi sebelum hidrasi selesai akan ditimpa nilai awal, dan klik sebelum itu tidak direspons.
export async function open(page: Page, path: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
}

// Setiap aksi yang mengubah data harus disetujui lewat dialog konfirmasi.
export async function confirm(page: Page, label: string) {
	const dialog = page.getByRole('alertdialog');
	await dialog.getByRole('button', { name: label, exact: true }).click();
	await expect(dialog).toBeHidden();
}

// Pemberitahuan di kanan atas.
export const notice = (page: Page, type: 'success' | 'error') =>
	page.locator(`[data-sonner-toast][data-type="${type}"]`);

// Href dari resolve() bisa relatif saat SSR, jadi URL dibaca setelah navigasi.
export async function openUser(page: Page, email: string) {
	await page.goto(`/admin/pengguna?cari=${encodeURIComponent(email)}`);
	await page
		.getByRole('row')
		.filter({ hasText: email })
		.getByRole('link', { name: 'Lihat' })
		.click();
	await expect(page).toHaveTitle(/ · Pengguna · IHC$/);
	// Tombol yang diklik sebelum hidrasi mengirim form tanpa dialog konfirmasi.
	await page.waitForLoadState('networkidle');
	return new URL(page.url()).pathname;
}
