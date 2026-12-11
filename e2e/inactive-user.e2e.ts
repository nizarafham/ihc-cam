import { expect, test } from '@playwright/test';
import { confirm, login, openUser, submitLogin } from './session.ts';

// Akun ini tidak dipakai test lain, karena test ini menonaktifkannya sementara.
const TARGET = 'pic.dua@ihc.test';

test.describe.configure({ mode: 'serial' });

test.afterAll(async ({ browser }) => {
	const page = await browser.newPage();
	await login(page, 'superadmin@ihc.test');
	await openUser(page, TARGET);
	const activate = page.getByRole('button', { name: 'Aktifkan akun' });
	if (await activate.isVisible()) {
		await activate.click();
		await confirm(page, 'Aktifkan akun');
		await expect(page.getByRole('button', { name: 'Nonaktifkan akun' })).toBeVisible();
	}
	await page.close();
});

test('menonaktifkan user mencabut sesinya dan menolak login berikutnya', async ({ browser }) => {
	const targetContext = await browser.newContext();
	const targetPage = await targetContext.newPage();
	await login(targetPage, TARGET);

	const adminPage = await browser.newPage();
	await login(adminPage, 'superadmin@ihc.test');
	await openUser(adminPage, TARGET);
	await adminPage.getByRole('button', { name: 'Nonaktifkan akun' }).click();
	await confirm(adminPage, 'Nonaktifkan akun');
	await expect(adminPage.getByText('Nonaktif', { exact: true })).toBeVisible();

	await targetPage.goto('/');
	await expect(targetPage).toHaveURL(/\/login$/);

	await submitLogin(targetPage, TARGET);
	await expect(targetPage.getByText(/^Login gagal/)).toBeVisible();
	await expect(targetPage).toHaveURL(/\/login/);

	await targetContext.close();
	await adminPage.close();
});
