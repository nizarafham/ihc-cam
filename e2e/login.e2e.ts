import { expect, test } from '@playwright/test';
import { login, submitLogin } from './session.ts';

const ROLE_ACCOUNTS = [
	{ email: 'superadmin@ihc.test', role: 'Superadmin', menus: ['Pengguna', 'Klinik', 'Audit log'] },
	{ email: 'admin.satu@ihc.test', role: 'Admin IHC', menus: ['Pengguna'] },
	{ email: 'dokter.satu@ihc.test', role: 'Dokter IHC', menus: [] },
	{ email: 'perawat.satu@ihc.test', role: 'Perawat IHC', menus: [] },
	{ email: 'farmasi.cam@ihc.test', role: 'Farmasi CAM', menus: [] },
	{ email: 'pic.satu@ihc.test', role: 'PIC Perusahaan', menus: [] }
];
const ADMIN_MENUS = ['Pengguna', 'Klinik', 'Audit log'];

for (const account of ROLE_ACCOUNTS) {
	test(`login sebagai ${account.role} menampilkan menu sesuai role`, async ({ page }) => {
		await login(page, account.email);
		await expect(page.getByRole('main').getByText(account.role, { exact: true })).toBeVisible();

		const nav = page.locator('[data-sidebar="menu"]');
		await expect(nav.getByRole('link', { name: 'Beranda' })).toBeVisible();
		await Promise.all(
			ADMIN_MENUS.map((menu) => {
				const link = nav.getByRole('link', { name: menu });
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

test('keluar mengakhiri sesi', async ({ page }) => {
	await login(page, 'perawat.satu@ihc.test');
	await page.getByRole('button', { name: 'Keluar' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await page.goto('/');
	await expect(page).toHaveURL(/\/login$/);
});
