import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { addDays, todayInJakarta } from '#lib/dates.ts';
import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { inventoryItems, itemPhotos, stockMinimums } from '#lib/server/db/schema/index.ts';
import {
	insertTestClinic,
	insertTestItem,
	insertTestUser,
	TEST_LIST
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { resolveBatches } from './batch.server.ts';
import { EXPIRY_WARNING_DAYS, LEDGER_TXN_TYPE, NO_BATCH, STOCK_CONDITION } from './constants.ts';
import { postLedger } from './ledger.server.ts';
import { ADJUSTMENT_DIRECTION, type AdjustmentInput } from './schema.ts';
import {
	countClinicExpiringStock,
	countClinicLowStock,
	countExpiringStock,
	countLowStock,
	getExpiringStock,
	getLedger,
	getLowStock,
	getStock,
	listItemMinimumPage,
	postAdjustment,
	setStockMinimum
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const ALL_STOCK: Omit<Parameters<typeof getStock>[1], 'locationId'> = {
	search: '',
	condition: null,
	below: null,
	paging: TEST_LIST.paging
};

async function actorWith(tx: Tx, role: Role, companyId: string | null = null): Promise<Actor> {
	const userId = await insertTestUser(tx);
	return { userId, grants: buildGrants([{ role, companyId }]) };
}

function adjustment(
	values: Pick<AdjustmentInput, 'locationId' | 'itemId' | 'itemUnitId' | 'qty'> &
		Partial<AdjustmentInput>
): AdjustmentInput {
	return {
		txnType: LEDGER_TXN_TYPE.ADJUSTMENT,
		direction: ADJUSTMENT_DIRECTION.IN,
		batchNumber: '',
		expiresOn: '',
		batchId: 0,
		reason: 'test',
		...values
	};
}

describe('postAdjustment (D-58)', () => {
	it('mengonversi satuan ke satuan dasar dan menolak pengurangan melebihi saldo (D-52)', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { locationId } = await insertTestClinic(tx, 'TEST-ADJ');
			const { itemId, baseItemUnitId, conversionItemUnitIds } = await insertTestItem(tx, {
				conversions: [10]
			});
			const [stripId] = conversionItemUnitIds;
			if (stripId === undefined) throw new Error('Satuan konversi tidak terbentuk');

			await postAdjustment(
				actor,
				adjustment({
					locationId,
					itemId,
					itemUnitId: stripId,
					qty: 3,
					txnType: LEDGER_TXN_TYPE.OPENING_BALANCE
				})
			);
			await expect(
				postAdjustment(
					actor,
					adjustment({
						locationId,
						itemId,
						itemUnitId: baseItemUnitId,
						qty: 31,
						direction: ADJUSTMENT_DIRECTION.OUT
					})
				)
			).rejects.toBeInstanceOf(ValidationError);

			const stock = await getStock(actor, { locationId, ...ALL_STOCK });
			expect(stock.rows.find((row) => row.itemId === itemId)?.qty).toBe(30);
		});
	});
});

describe('getStock', () => {
	it('disaring per kondisi stok dan saldo kurang dari angka tertentu', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { locationId } = await insertTestClinic(tx, 'TEST-FILTER');
			const [low, enough, emptied, noMinimum] = await Promise.all([
				insertTestItem(tx),
				insertTestItem(tx),
				insertTestItem(tx),
				insertTestItem(tx)
			]);
			// Berurutan: setiap panggilan service membuka savepoint di koneksi yang sama.
			await setStockMinimum(actor, low.itemId, { locationId, minQty: 10 }, context);
			await setStockMinimum(actor, enough.itemId, { locationId, minQty: 10 }, context);
			const stockIn = async (
				item: typeof low,
				qty: number,
				direction: AdjustmentInput['direction'] = ADJUSTMENT_DIRECTION.IN
			) =>
				postAdjustment(
					actor,
					adjustment({
						locationId,
						itemId: item.itemId,
						itemUnitId: item.baseItemUnitId,
						qty,
						direction
					})
				);
			await stockIn(low, 5);
			await stockIn(enough, 10);
			await stockIn(emptied, 3);
			await stockIn(emptied, 3, ADJUSTMENT_DIRECTION.OUT);
			await stockIn(noMinimum, 2);

			const itemsOf = async (filter: Partial<typeof ALL_STOCK>) => {
				const stock = await getStock(actor, { ...ALL_STOCK, ...filter, locationId });
				const ids = stock.rows.map((row) => row.itemId).sort((a, b) => a - b);
				expect(stock.total).toBe(ids.length);
				return ids;
			};
			const sorted = (...items: (typeof low)[]) =>
				items.map((item) => item.itemId).sort((a, b) => a - b);

			expect(await itemsOf({ condition: STOCK_CONDITION.LOW })).toEqual(sorted(low));
			expect(await itemsOf({ condition: STOCK_CONDITION.EMPTY })).toEqual(sorted(emptied));
			expect(await itemsOf({ below: 6 })).toEqual(sorted(low, emptied, noMinimum));
			expect(await itemsOf({ below: 6, condition: STOCK_CONDITION.LOW })).toEqual(sorted(low));
		});
	});

	it('menampilkan item yang belum pernah masuk jika minimumnya diatur, sama dengan angka stok menipis (AC-INV-02, D-83)', async () => {
		await withRollback(async (tx) => {
			const pharmacist = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const nurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-MINIMUM');
			const { locationId } = await insertTestClinic(tx, 'TEST-MINIMUM');
			const other = await insertTestClinic(tx, 'TEST-MINIMUM-LAIN');
			const [neverStocked, inactive, withoutMinimum] = await Promise.all([
				insertTestItem(tx),
				insertTestItem(tx),
				insertTestItem(tx)
			]);
			await tx.insert(stockMinimums).values([
				{ itemId: neverStocked.itemId, locationId, minQty: 10 },
				{ itemId: neverStocked.itemId, locationId: other.locationId, minQty: 10 },
				{ itemId: inactive.itemId, locationId, minQty: 10 },
				{ itemId: withoutMinimum.itemId, locationId, minQty: 0 }
			]);
			await tx
				.update(inventoryItems)
				.set({ isActive: false })
				.where(eq(inventoryItems.id, inactive.itemId));

			const rowsOf = async (condition: typeof ALL_STOCK.condition) => {
				const stock = await getStock(pharmacist, { ...ALL_STOCK, condition, locationId });
				expect(stock.total).toBe(stock.rows.length);
				return stock.rows.map(({ itemId, qty, minQty, isLow }) => ({ itemId, qty, minQty, isLow }));
			};
			const expected = [{ itemId: neverStocked.itemId, qty: 0, minQty: 10, isLow: true }];
			expect(await rowsOf(null)).toEqual(expected);
			expect(await rowsOf(STOCK_CONDITION.LOW)).toEqual(expected);

			// Perawat hanya melihat stok menipis IHC-nya sendiri, sebanyak angkanya di menu.
			const lowStock = await getLowStock(nurse, TEST_LIST.paging);
			expect(lowStock.rows.map((row) => [row.locationId, row.itemId])).toEqual([
				[locationId, neverStocked.itemId]
			]);
			expect(await countClinicLowStock(nurse)).toBe(1);
		});
	});

	it('membawa versi foto item, supaya foto tampil di daftar stok (D-78)', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { locationId } = await insertTestClinic(tx, 'TEST-FOTO');
			const [withPhoto, withoutPhoto] = await Promise.all([insertTestItem(tx), insertTestItem(tx)]);
			await tx.insert(itemPhotos).values({
				itemId: withPhoto.itemId,
				contentType: 'image/jpeg',
				sizeBytes: 3,
				content: Buffer.from([0xff, 0xd8, 0xff]),
				createdBy: actor.userId
			});
			const stockIn = (item: typeof withPhoto) =>
				postAdjustment(
					actor,
					adjustment({ locationId, itemId: item.itemId, itemUnitId: item.baseItemUnitId, qty: 1 })
				);
			// Berurutan: setiap panggilan service membuka savepoint di koneksi yang sama.
			await stockIn(withPhoto);
			await stockIn(withoutPhoto);

			const { rows } = await getStock(actor, { ...ALL_STOCK, locationId });
			const versionOf = (itemId: number) => rows.find((row) => row.itemId === itemId)?.photoVersion;
			expect(versionOf(withPhoto.itemId)).toEqual(expect.any(Number));
			expect(versionOf(withoutPhoto.itemId)).toBeNull();
		});
	});
});

describe('getLowStock (D-54)', () => {
	it('memuat item di bawah minimum, termasuk yang belum punya saldo (AC-INV-02)', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const countBefore = await countLowStock();
			const { locationId } = await insertTestClinic(tx, 'TEST-LOW');
			const [low, empty, enough] = await Promise.all([
				insertTestItem(tx),
				insertTestItem(tx),
				insertTestItem(tx)
			]);
			// Berurutan: setiap panggilan service membuka savepoint di koneksi yang sama.
			await setStockMinimum(actor, low.itemId, { locationId, minQty: 10 }, context);
			await setStockMinimum(actor, empty.itemId, { locationId, minQty: 10 }, context);
			await setStockMinimum(actor, enough.itemId, { locationId, minQty: 10 }, context);
			await postAdjustment(
				actor,
				adjustment({ locationId, itemId: low.itemId, itemUnitId: low.baseItemUnitId, qty: 5 })
			);
			await postAdjustment(
				actor,
				adjustment({
					locationId,
					itemId: enough.itemId,
					itemUnitId: enough.baseItemUnitId,
					qty: 10
				})
			);

			const lowStock = await getLowStock(actor, TEST_LIST.paging);
			const rows = lowStock.rows.filter((row) => row.locationId === locationId);

			expect(
				rows
					.map((row) => ({ itemId: row.itemId, qty: row.qty }))
					.sort((a, b) => a.itemId - b.itemId)
			).toEqual([
				{ itemId: low.itemId, qty: 5 },
				{ itemId: empty.itemId, qty: 0 }
			]);
			expect(await countLowStock()).toBe(countBefore + 2);
		});
	});

	it('daftar minimum per lokasi bisa dicari, termasuk gudang lewat namanya', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const [{ locationId }] = await Promise.all([
				insertTestClinic(tx, 'TEST-CARI-A'),
				insertTestClinic(tx, 'TEST-CARI-B')
			]);
			const { itemId } = await insertTestItem(tx);
			await setStockMinimum(actor, itemId, { locationId, minQty: 7 }, context);
			const search = (term: string) =>
				listItemMinimumPage(actor, itemId, { search: term, paging: TEST_LIST.paging });

			const clinics = await search('test-cari');
			expect(clinics.minimums.map(({ name, minQty }) => ({ name, minQty }))).toEqual([
				{ name: 'IHC TEST-CARI-A', minQty: 7 },
				{ name: 'IHC TEST-CARI-B', minQty: null }
			]);
			expect((await search('gudang')).minimums.map((row) => row.name)).toEqual([
				'Gudang Farmasi CAM'
			]);
			const all = await search('');
			expect(all.minimums[0]?.name).toBe('Gudang Farmasi CAM');
			expect(all.total).toBeGreaterThanOrEqual(3);
		});
	});

	it('klinik hanya melihat lokasinya sendiri, tanpa gudang', async () => {
		await withRollback(async (tx) => {
			await Promise.all([
				insertTestClinic(tx, 'TEST-SCOPE-A'),
				insertTestClinic(tx, 'TEST-SCOPE-B')
			]);
			const admin = await actorWith(tx, ROLE.IHC_ADMIN, 'TEST-SCOPE-A');
			const { itemId } = await insertTestItem(tx);

			const { minimums, total } = await listItemMinimumPage(admin, itemId, {
				search: '',
				paging: TEST_LIST.paging
			});
			expect({ names: minimums.map((row) => row.name), total }).toEqual({
				names: ['IHC TEST-SCOPE-A'],
				total: 1
			});
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 lokasi', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { itemId } = await insertTestItem(tx);
			const query = { search: 'TEST-QRY', paging: TEST_LIST.paging };
			await insertTestClinic(tx, 'TEST-QRY-0');
			const single = await countQueries(() => listItemMinimumPage(actor, itemId, query));
			await Promise.all(
				Array.from({ length: 49 }, (_, index) => insertTestClinic(tx, `TEST-QRY-${index + 1}`))
			);
			const many = await countQueries(() => listItemMinimumPage(actor, itemId, query));

			expect(many).toBe(single);
			expect((await listItemMinimumPage(actor, itemId, query)).minimums).toHaveLength(50);
		});
	});

	it('mencatat pembuat minimum dan pengubah terakhirnya (D-77)', async () => {
		await withRollback(async (tx) => {
			const [creator, editor] = await Promise.all([
				actorWith(tx, ROLE.CAM_PHARMACIST),
				actorWith(tx, ROLE.CAM_PHARMACIST)
			]);
			const { locationId } = await insertTestClinic(tx, 'TEST-MIN');
			const { itemId } = await insertTestItem(tx);
			const selectMinimum = () =>
				tx
					.select({
						minQty: stockMinimums.minQty,
						createdBy: stockMinimums.createdBy,
						updatedBy: stockMinimums.updatedBy
					})
					.from(stockMinimums)
					.where(and(eq(stockMinimums.itemId, itemId), eq(stockMinimums.locationId, locationId)));

			await setStockMinimum(creator, itemId, { locationId, minQty: 10 }, context);
			expect(await selectMinimum()).toEqual([
				{ minQty: 10, createdBy: creator.userId, updatedBy: null }
			]);
			await setStockMinimum(editor, itemId, { locationId, minQty: 20 }, context);
			expect(await selectMinimum()).toEqual([
				{ minQty: 20, createdBy: creator.userId, updatedBy: editor.userId }
			]);
		});
	});
});

describe('akses lokasi', () => {
	it('menjawab 404 untuk stok klinik di luar scope (ERR-17)', async () => {
		await withRollback(async (tx) => {
			const nurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-SATU');
			await insertTestClinic(tx, 'TEST-SATU');
			const other = await insertTestClinic(tx, 'TEST-DUA');

			await expect(
				getStock(nurse, { locationId: other.locationId, ...ALL_STOCK })
			).rejects.toBeInstanceOf(NotFoundError);
		});
	});
});

// Item tanpa batch dengan saldo 5 dan minimum 10, jadi muncul di saldo, riwayat, dan stok menipis.
async function stockedItems(tx: Tx, locationId: number, actorUserId: string, count: number) {
	const items = await Promise.all(Array.from({ length: count }, () => insertTestItem(tx)));
	const batches = await resolveBatches(
		tx,
		items.map((item) => ({
			item: { id: item.itemId, requiresBatch: false },
			batchNumber: NO_BATCH,
			expiresOn: null
		}))
	);
	await postLedger(
		tx,
		batches.map(({ item, batchId }) => ({
			locationId,
			itemId: item.id,
			batchId,
			qtyDelta: 5,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'test',
			actorUserId
		}))
	);
	await tx
		.insert(stockMinimums)
		.values(items.map((item) => ({ itemId: item.itemId, locationId, minQty: 10 })));
}

// Satu item wajib batch dengan satu batch per tanggal kedaluwarsa, masing-masing bersaldo 5.
async function stockedBatches(
	tx: Tx,
	locationId: number,
	actorUserId: string,
	expiryDates: string[]
) {
	const { itemId } = await insertTestItem(tx, { requiresBatch: true });
	const batches = await resolveBatches(
		tx,
		expiryDates.map((expiresOn, index) => ({
			item: { id: itemId, requiresBatch: true },
			batchNumber: `B-${index}`,
			expiresOn
		}))
	);
	await postLedger(
		tx,
		batches.map(({ batchId }) => ({
			locationId,
			itemId,
			batchId,
			qtyDelta: 5,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'test',
			actorUserId
		}))
	);
	return { itemId, batchIds: batches.map((batch) => batch.batchId) };
}

describe('stok kedaluwarsa dan yang akan kedaluwarsa (D-86)', () => {
	const today = todayInJakarta();
	const LAST_WARNED = addDays(today, EXPIRY_WARNING_DAYS);

	it('memuat batch bersaldo sampai 90 hari ke depan, yang paling dulu di atas', async () => {
		await withRollback(async (tx) => {
			const { locationId } = await insertTestClinic(tx, 'TEST-EXP');
			const nurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-EXP');
			const totalBefore = await countExpiringStock();
			const emptyDate = addDays(today, 5);
			const { itemId, batchIds } = await stockedBatches(tx, locationId, nurse.userId, [
				LAST_WARNED,
				addDays(LAST_WARNED, 1),
				today,
				addDays(today, -1),
				emptyDate
			]);
			// Batch yang saldonya habis tidak perlu ditindaklanjuti.
			await postLedger(tx, [
				{
					locationId,
					itemId,
					batchId: batchIds[4] ?? 0,
					qtyDelta: -5,
					txnType: LEDGER_TXN_TYPE.ADJUSTMENT,
					referenceType: null,
					referenceId: null,
					reason: 'test',
					actorUserId: nurse.userId
				}
			]);

			const { rows, total } = await getExpiringStock(nurse, TEST_LIST.paging);
			expect(rows.map((row) => row.daysLeft)).toEqual([-1, 0, EXPIRY_WARNING_DAYS]);
			expect(rows[0]).toMatchObject({ batchNumber: 'B-3', qty: 5, locationName: 'IHC TEST-EXP' });
			// Angka di notifikasi sama dengan jumlah baris di daftarnya.
			expect(total).toBe(3);
			expect(await countClinicExpiringStock(nurse)).toBe(3);
			expect(await countExpiringStock()).toBe(totalBefore + 3);

			const stock = await getStock(nurse, { locationId, ...ALL_STOCK });
			const soon = stock.rows[0]?.batches.filter((batch) => batch.isExpiringSoon);
			expect(soon?.map((batch) => batch.expiresOn)).toEqual([today, LAST_WARNED]);
		});
	});

	it('klinik lain tidak melihatnya', async () => {
		await withRollback(async (tx) => {
			const { locationId } = await insertTestClinic(tx, 'TEST-EXP-A');
			await insertTestClinic(tx, 'TEST-EXP-B');
			const other = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-EXP-B');
			await stockedBatches(tx, locationId, other.userId, [today]);

			expect(await getExpiringStock(other, TEST_LIST.paging)).toEqual({ rows: [], total: 0 });
			expect(await countClinicExpiringStock(other)).toBe(0);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 batch', async () => {
		await withRollback(async (tx) => {
			const { locationId } = await insertTestClinic(tx, 'TEST-EXP-Q');
			const nurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-EXP-Q');
			const queries = () => countQueries(() => getExpiringStock(nurse, TEST_LIST.paging));
			await stockedBatches(tx, locationId, nurse.userId, [today]);
			const single = await queries();
			const dates = Array.from({ length: 49 }, (_, index) => addDays(today, index));
			await stockedBatches(tx, locationId, nurse.userId, dates);

			expect(await queries()).toBe(single);
			expect((await getExpiringStock(nurse, TEST_LIST.paging)).rows).toHaveLength(50);
		});
	});
});

describe('daftar stok', () => {
	it('memakai jumlah query yang sama untuk 1 dan 50 item di saldo, riwayat, dan stok menipis', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { locationId } = await insertTestClinic(tx, 'TEST-QUERY');
			const queriesPerList = async () => [
				await countQueries(() => getStock(actor, { locationId, ...ALL_STOCK })),
				await countQueries(() => getLedger(actor, { locationId, ...TEST_LIST })),
				await countQueries(() => getLowStock(actor, TEST_LIST.paging))
			];

			await stockedItems(tx, locationId, actor.userId, 1);
			const single = await queriesPerList();
			await stockedItems(tx, locationId, actor.userId, 49);
			const many = await queriesPerList();

			expect((await getStock(actor, { locationId, ...ALL_STOCK })).total).toBe(50);
			expect(many).toEqual(single);
		});
	});
});
