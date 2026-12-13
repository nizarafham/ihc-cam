import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { stockMinimums } from '#lib/server/db/schema/index.ts';
import {
	insertTestClinic,
	insertTestItem,
	insertTestUser,
	TEST_LIST
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { resolveBatches } from './batch.server.ts';
import { LEDGER_TXN_TYPE, NO_BATCH } from './constants.ts';
import { postLedger } from './ledger.server.ts';
import { ADJUSTMENT_DIRECTION, type AdjustmentInput } from './schema.ts';
import {
	countLowStock,
	getLedger,
	getLowStock,
	getStock,
	postAdjustment,
	setStockMinimum
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };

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

			const stock = await getStock(actor, { locationId, search: '', paging: TEST_LIST.paging });
			expect(stock.rows.find((row) => row.itemId === itemId)?.qty).toBe(30);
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
				getStock(nurse, { locationId: other.locationId, search: '', paging: TEST_LIST.paging })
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

describe('daftar stok', () => {
	it('memakai jumlah query yang sama untuk 1 dan 50 item di saldo, riwayat, dan stok menipis', async () => {
		await withRollback(async (tx) => {
			const actor = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const { locationId } = await insertTestClinic(tx, 'TEST-QUERY');
			const queriesPerList = async () => [
				await countQueries(() =>
					getStock(actor, { locationId, search: '', paging: TEST_LIST.paging })
				),
				await countQueries(() => getLedger(actor, { locationId, ...TEST_LIST })),
				await countQueries(() => getLowStock(actor, TEST_LIST.paging))
			];

			await stockedItems(tx, locationId, actor.userId, 1);
			const single = await queriesPerList();
			await stockedItems(tx, locationId, actor.userId, 49);
			const many = await queriesPerList();

			expect(
				(await getStock(actor, { locationId, search: '', paging: TEST_LIST.paging })).total
			).toBe(50);
			expect(many).toEqual(single);
		});
	});
});
