import { expect, test } from '@playwright/test';
import { login, submitLogin } from './session.ts';

const ROLE_ACCOUNTS = [
	{ email: 'superadmin@ihc.test', role: 'Superadmin', menus: ['Pengguna', 'IHC', 'Audit Log'] },
	{ email: 'admin.satu@ihc.test', role: 'Admin IHC', menus: ['Pengguna'] },
	{ email: 'perawat.satu@ihc.test', role: 'Dokter/Perawat IHC', menus: [] },
	{ email: 'farmasi.cam@ihc.test', role: 'Farmasi CAM', menus: [] },
	{ email: 'pic.satu@ihc.test', role: 'PIC Perusahaan', menus: [] }
];
const ADMIN_MENUS = ['Pengguna', 'IHC', 'Audit Log'];

for (const account of ROLE_ACCOUNTS) {
	test(`login sebagai ${account.role} menampilkan menu sesuai role`, async ({ page }) => {
		await login(page, account.email);
		await expect(page.getByRole('main').getByText(account.role, { exact: true })).toBeVisible();

		const nav = page.locator('[data-sidebar="menu"]');
		await expect(nav.getByRole('link', { name: 'Beranda' })).toBeVisible();
		await Promise.all(
			ADMIN_MENUS.map((menu) => {
				const link = nav.getByRole('link', { name: menu, exact: true });
				return account.menus.includes(menu)
					? expect(link).toBeVisible()
					: expect(link).toHaveCount(0);
			})
		);
	});
}

test('password salah ditolak dengan pesan umum', async ({ page }) => {
	await submitLogin(page, 'admin.satu@ihc.test', 'password-yang-salah');
	await expect(page.getByText(/^Login gagal/)).toBeVisible();
	await expect(page).toHaveURL(/\/login/);
});

test('halaman aplikasi tanpa sesi diarahkan ke login', async ({ page }) => {
	await page.goto('/admin/pengguna');
	await expect(page).toHaveURL(/\/login$/);
});

test('menu akun di navbar membuka profil', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	await page.getByRole('button', { name: 'Hi, Perawat IHC Satu' }).click();
	await page.getByRole('menuitem', { name: 'Profil' }).click();
	await expect(page.getByRole('heading', { name: 'Profil', exact: true })).toBeVisible();
	await expect(page.getByRole('main').getByText('perawat.satu@ihc.test')).toBeVisible();
	const access = page.getByRole('row').filter({ hasText: 'Dokter/Perawat IHC' });
	await expect(access).toContainText('PT CONTOH SATU');
});

test('di HP menu samping tertutup setelah memilih menu', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await login(page, 'perawat.satu@ihc.test');
	await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
	const sidebar = page.getByRole('dialog', { name: 'Sidebar' });
	await sidebar.getByRole('link', { name: 'Riwayat Kunjungan' }).click();
	await expect(page).toHaveURL(/\/kunjungan\/riwayat/);
	await expect(sidebar).toBeHidden();
});

test('alamat yang tidak ada menampilkan gambar 404 dan tombol ke beranda', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	const response = await page.goto('/alamat-yang-tidak-ada');
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('img', { name: /Halaman tidak ditemukan/ })).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke beranda' }).click();
	await expect(page.locator('[data-sidebar="menu"]')).toBeVisible();
});

test('keluar mengakhiri sesi', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	await page.getByRole('button', { name: 'Hi, Perawat IHC Satu' }).click();
	await page.getByRole('menuitem', { name: 'Keluar' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await page.goto('/');
	await expect(page).toHaveURL(/\/login$/);
});
