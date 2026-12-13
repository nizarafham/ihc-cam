import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { inventoryLedger } from '#lib/server/db/schema/index.ts';
import { insertTestItem, insertTestUser, TEST_LIST } from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import * as repository from './repository.server.ts';
import { createReceipt, getReceipt, listReceipts } from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

async function setup(tx: Tx) {
	const userId = await insertTestUser(tx);
	const actor: Actor = {
		userId,
		grants: buildGrants([{ role: ROLE.CAM_PHARMACIST, companyId: null }])
	};
	const supplierId = await repository.insertSupplier(tx, {
		name: `PT PEMASOK ${crypto.randomUUID().slice(0, 8)}`,
		phone: null,
		address: null
	});
	// 1 box = 10 strip = 100 tablet (AC-INV-06).
	const tablet = await insertTestItem(tx, { requiresBatch: true, conversions: [10, 100] });
	const gauze = await insertTestItem(tx);
	return { actor, supplierId, tablet, gauze };
}

async function ledgerOf(tx: Tx, receiptId: number) {
	return tx
		.select({
			locationId: inventoryLedger.locationId,
			itemId: inventoryLedger.itemId,
			qtyDelta: inventoryLedger.qtyDelta
		})
		.from(inventoryLedger)
		.where(
			and(
				eq(inventoryLedger.referenceType, REFERENCE_TYPE.PURCHASE_RECEIPT),
				eq(inventoryLedger.referenceId, receiptId)
			)
		)
		.orderBy(inventoryLedger.id);
}

describe('createReceipt (D-50, D-71)', () => {
	it('menambah ledger gudang tanpa harga beli dan nomor faktur (AC-INV-06)', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, tablet, gauze } = await setup(tx);
			const [, boxId] = tablet.conversionItemUnitIds;
			if (boxId === undefined) throw new Error('Satuan box tidak terbentuk');

			const receiptId = await createReceipt(actor, {
				supplierId,
				receivedOn: '2026-12-09',
				note: '',
				lines: [
					{ itemId: tablet.itemId, itemUnitId: boxId, qty: 2, expiresOn: '2027-12-31' },
					{ itemId: gauze.itemId, itemUnitId: gauze.baseItemUnitId, qty: 30, expiresOn: '' }
				]
			});

			const warehouseId = await requireWarehouseId(tx);
			expect(await ledgerOf(tx, receiptId)).toEqual([
				{ locationId: warehouseId, itemId: tablet.itemId, qtyDelta: 200 },
				{ locationId: warehouseId, itemId: gauze.itemId, qtyDelta: 30 }
			]);
			const { lines } = await getReceipt(receiptId);
			expect(lines.map(({ expiresOn, qtyBase }) => ({ expiresOn, qtyBase }))).toEqual([
				{ expiresOn: '2027-12-31', qtyBase: 200 },
				{ expiresOn: null, qtyBase: 30 }
			]);
		});
	});

	it('kedaluwarsa opsional; kedaluwarsa yang sama masuk batch yang sama', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, tablet } = await setup(tx);
			const receive = (expiresOn: string) =>
				createReceipt(actor, {
					supplierId,
					receivedOn: '2026-12-09',
					note: '',
					lines: [{ itemId: tablet.itemId, itemUnitId: tablet.baseItemUnitId, qty: 10, expiresOn }]
				});
			await receive('2027-06-30');
			await receive('');
			await receive('2027-06-30');

			const batches = await tx
				.select({ batchId: inventoryLedger.batchId })
				.from(inventoryLedger)
				.where(eq(inventoryLedger.itemId, tablet.itemId));
			expect(new Set(batches.map((row) => row.batchId)).size).toBe(2);
		});
	});
});

describe('listReceipts', () => {
	it('memakai jumlah query yang sama untuk 1 dan 50 penerimaan', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId } = await setup(tx);
			const insert = () =>
				repository.insertReceipt(tx, {
					supplierId,
					receivedOn: '2026-12-09',
					note: null,
					createdBy: actor.userId
				});
			await insert();
			const single = await countQueries(() => listReceipts({ search: 'PEMASOK', ...TEST_LIST }));
			await Promise.all(Array.from({ length: 49 }, insert));
			const many = await countQueries(() => listReceipts({ search: 'PEMASOK', ...TEST_LIST }));

			expect(many).toBe(single);
		});
	});
});
