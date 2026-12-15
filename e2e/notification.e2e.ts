import { expect, test, type Page } from '@playwright/test';
import { confirm, login, open } from './session.ts';

const PHARMACIST = 'farmasi.cam@ihc.test';
const STAFF_SATU = 'perawat.satu@ihc.test';
const PIC_SATU = 'pic.satu@ihc.test';
const SUMMARY_URL = '**/notifikasi/jumlah';

const bell = (page: Page) => page.getByRole('link', { name: /^Notifikasi/ });

// Sama seperti user kembali ke tab ini: angka disegarkan tanpa menunggu satu menit.
const returnToTab = (page: Page) =>
	page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

async function requestSupply(page: Page) {
	await open(page, '/stok/permintaan/baru');
	await page.getByLabel('Item', { exact: true }).click();
	await page.getByPlaceholder('Cari kode atau nama').fill('BHP-001');
	await page.getByRole('option', { name: /BHP-001/ }).click();
	await page.getByLabel('Jumlah', { exact: true }).fill('1');
	await page.getByRole('button', { name: 'Ajukan permintaan' }).click();
	await confirm(page, 'Ajukan');
	await expect(page.getByRole('heading', { name: /^Permintaan PS-CMP-001-/ })).toBeVisible();
	const path = new URL(page.url()).pathname;
	return { path, number: path.split('/').at(-1) ?? '' };
}

// Test lain juga membuat permintaan di saat yang sama, jadi dicari lewat nomornya.
const itemOf = (page: Page, title: string, number: string) =>
	page.getByRole('listitem').filter({ hasText: title }).filter({ hasText: number });

test('permintaan stok memberi tahu Farmasi CAM, penolakannya memberi tahu pengaju (D-83)', async ({
	browser
}) => {
	const nurse = await browser.newPage();
	const pharmacist = await browser.newPage();
	await login(nurse, STAFF_SATU);
	await login(pharmacist, PHARMACIST);
	const { path, number } = await requestSupply(nurse);

	await returnToTab(pharmacist);
	await expect(bell(pharmacist)).toHaveAccessibleName(/^Notifikasi, \d+ perlu dilihat$/);
	await bell(pharmacist).click();
	await expect(pharmacist.getByText('Permintaan stok belum disetujui atau ditolak')).toBeVisible();
	const submitted = itemOf(pharmacist, 'Permintaan stok baru', number);
	await expect(submitted).toContainText('(belum dibaca)');
	await submitted.getByRole('button', { name: 'Lihat' }).click();
	await expect(pharmacist).toHaveURL(path);

	await pharmacist.waitForLoadState('networkidle');
	await pharmacist.getByLabel(/^Alasan/).fill('Stok gudang sedang dihitung ulang');
	await pharmacist.getByRole('button', { name: 'Tolak' }).click();
	await confirm(pharmacist, 'Tolak');
	await expect(pharmacist.getByRole('heading', { name: /Ditolak$/ })).toBeVisible();
	await bell(pharmacist).click();
	await expect(itemOf(pharmacist, 'Permintaan stok baru', number)).not.toContainText(
		'(belum dibaca)'
	);

	await bell(nurse).click();
	const rejected = itemOf(nurse, 'Permintaan stok ditolak', number);
	await expect(rejected).not.toContainText('Stok gudang sedang dihitung ulang');
	await rejected.getByRole('button', { name: 'Lihat' }).click();
	await expect(nurse).toHaveURL(path);
});

test('angka lonceng dan menu disegarkan tanpa memuat ulang halaman (D-83)', async ({ page }) => {
	await login(page, STAFF_SATU);
	await page.route(SUMMARY_URL, (route) =>
		route.fulfill({
			json: {
				unread: 2,
				waiting: [
					{ kind: 'SHIPMENT_TO_RECEIVE', total: 3 },
					{ kind: 'LOW_STOCK', total: 120 }
				]
			}
		})
	);
	await page.waitForLoadState('networkidle');
	await returnToTab(page);

	await expect(bell(page)).toHaveAccessibleName('Notifikasi, 125 perlu dilihat');
	await expect(bell(page)).toHaveText('99+');
	const menu = (name: string) =>
		page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
	await expect(menu('Permintaan Stok')).toContainText('3');
	await expect(menu('Stok')).toContainText('99+');
	await expect(menu('Retur Stok')).not.toContainText('menunggu tindakan');
});

test('angka stok menipis menunjuk ke obatnya, dari halaman notifikasi dan halaman Stok (D-83)', async ({
	page
}) => {
	await login(page, STAFF_SATU);
	await bell(page).click();
	const lowStock = page.getByRole('listitem').filter({ hasText: 'Stok menipis' });
	await lowStock.getByRole('link', { name: 'Lihat', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Stok Menipis' })).toBeVisible();
	const firstRow = page.getByRole('row').nth(1);
	await expect(firstRow).toContainText('IHC Contoh Satu');
	const code = await firstRow.getByRole('cell').nth(2).locator('p').last().innerText();
	// Halaman master obat bukan untuk Dokter/Perawat.
	await expect(page.getByRole('columnheader', { name: 'Aksi' })).toHaveCount(0);

	await page.getByRole('link', { name: 'Stok', exact: true }).first().click();
	await expect(page.getByRole('row').filter({ hasText: code })).toContainText('Menipis');
	// Halaman Stok juga bisa menampilkan angka stok kedaluwarsa (D-86).
	await page
		.getByRole('list', { name: 'Menunggu tindakan Anda' })
		.getByRole('listitem')
		.filter({ hasText: 'Stok menipis' })
		.getByRole('link')
		.click();
	await expect(page).toHaveURL(/\/stok\/menipis$/);
});

test('angka di menu Permintaan Stok menunjuk ke kiriman yang belum diterima (D-83)', async ({
	page
}) => {
	await login(page, STAFF_SATU);
	await page.route(SUMMARY_URL, (route) =>
		route.fulfill({
			json: { unread: 0, waiting: [{ kind: 'SHIPMENT_TO_RECEIVE', total: 1 }] }
		})
	);
	await page.getByRole('link', { name: 'Permintaan Stok', exact: true }).click();
	const notice = page.getByRole('list', { name: 'Menunggu tindakan Anda' });
	await expect(notice).toContainText('Kiriman dari Farmasi CAM belum dikonfirmasi diterima');
	await notice.getByRole('link', { name: 'Lihat', exact: true }).click();
	await expect(page).toHaveURL(/\/stok\/permintaan\?status=SHIPPED$/);
	await expect(notice).toHaveCount(0);
});

test('isian yang belum disimpan tetap ada saat penyegaran angka gagal (D-83)', async ({ page }) => {
	await login(page, STAFF_SATU);
	await open(page, '/stok/permintaan/baru');
	const note = page.getByLabel('Catatan');
	await note.fill('Belum disimpan');

	await page.route(SUMMARY_URL, (route) => route.abort());
	const failed = page.waitForEvent('requestfailed');
	await returnToTab(page);
	await failed;

	await expect(note).toHaveValue('Belum disimpan');
	await expect(page.getByRole('button', { name: 'Ajukan permintaan' })).toBeVisible();
});

test('PIC punya lonceng kosong: pekerjaan klinik dan stok tidak sampai ke PIC (D-83)', async ({
	page
}) => {
	await login(page, PIC_SATU);
	await expect(bell(page)).toHaveAccessibleName('Notifikasi');
	await bell(page).click();
	await expect(page.getByText('Belum ada notifikasi')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Tandai semua dibaca' })).toHaveCount(0);
});
