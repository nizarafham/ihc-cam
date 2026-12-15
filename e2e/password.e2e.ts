import { expect, test, type Browser } from '@playwright/test';
import { confirm, login, notice, open, openUser, SEED_PASSWORD, submitLogin } from './session.ts';

// Akun ini tidak dipakai test lain, karena passwordnya diganti sementara.
const TARGET = 'admin.dua@ihc.test';
const TEMPORARY_PASSWORD = 'password-sementara-e2e';

test.describe.configure({ mode: 'serial' });

// Superadmin mengembalikan password dari seed.
async function restorePassword(browser: Browser) {
	const admin = await browser.newPage();
	await login(admin, 'superadmin@ihc.test');
	await openUser(admin, TARGET);
	await admin.getByRole('button', { name: 'Atur ulang password' }).click();
	const dialog = admin.getByRole('dialog');
	await dialog.getByLabel('Password baru').fill(SEED_PASSWORD);
	await dialog.getByRole('button', { name: 'Atur ulang password' }).click();
	await confirm(admin, 'Atur ulang');
	await expect(dialog).toBeHidden();
	await expect(notice(admin, 'success')).toBeVisible();
	await admin.close();
}

// Juga saat test di tengah jalan gagal, supaya akun contoh tetap bisa dipakai.
test.afterAll(({ browser }) => restorePassword(browser));

test('user mengganti passwordnya sendiri, admin mengaturnya ulang (D-85)', async ({ browser }) => {
	const page = await browser.newPage();
	await login(page, TARGET);
	await open(page, '/profil');
	await page.getByRole('button', { name: 'Ganti password' }).click();
	const dialog = page.getByRole('dialog');
	const change = async (currentPassword: string) => {
		await dialog.getByLabel('Password sekarang').fill(currentPassword);
		await dialog.getByLabel('Password baru', { exact: true }).fill(TEMPORARY_PASSWORD);
		await dialog.getByLabel('Ulangi password baru').fill(TEMPORARY_PASSWORD);
		await dialog.getByRole('button', { name: 'Ganti password' }).click();
		await confirm(page, 'Ganti password');
	};
	await change('password-yang-salah');
	await expect(notice(page, 'error')).toContainText('Password sekarang salah.');
	await change(SEED_PASSWORD);
	await expect(dialog).toBeHidden();

	// Perangkat yang dipakai mengganti tetap masuk; password lama tidak berlaku lagi.
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Profil', exact: true })).toBeVisible();
	const otherContext = await browser.newContext();
	const other = await otherContext.newPage();
	await submitLogin(other, TARGET);
	await expect(other.getByText(/^Login gagal/)).toBeVisible();
	await submitLogin(other, TARGET, TEMPORARY_PASSWORD);
	await expect(other.getByRole('heading', { name: /^Selamat datang/ })).toBeVisible();

	await restorePassword(browser);
	await page.goto('/profil');
	await expect(page).toHaveURL(/\/login$/);
	await login(page, TARGET);
	await otherContext.close();
});

test('login ditahan setelah lima kali salah (D-85)', async ({ page, baseURL }) => {
	// Email yang tidak terdaftar, supaya akun contoh tidak ikut terkunci.
	const email = `salah-${Date.now()}@ihc.test`;
	const attempts = await Promise.all(
		Array.from({ length: 5 }, () =>
			page.request.post('/login?/masuk', {
				form: { email, password: 'salah' },
				headers: { origin: baseURL ?? '' }
			})
		)
	);
	expect(attempts.map((response) => response.status())).toEqual([400, 400, 400, 400, 400]);
	await submitLogin(page, email, 'salah');
	await expect(page.getByText(/^Terlalu banyak percobaan/)).toBeVisible();
});
