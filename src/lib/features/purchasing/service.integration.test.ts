import { and, eq, inArray } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { inventoryLedger, suppliers, units } from '#lib/server/db/schema/index.ts';
import {
	insertTestItem,
	insertTestUser,
	TEST_LIST,
	testDocumentNumber
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import * as repository from './repository.server.ts';
import {
	createReceipt,
	createSupplier,
	getReceipt,
	listReceipts,
	setSupplierActive,
	updateSupplier
} from './service.server.ts';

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
	const supplierId = await repository.insertSupplier(
		tx,
		{ name: `PT PEMASOK ${crypto.randomUUID().slice(0, 8)}`, phone: null, address: null },
		userId
	);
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

			const { id: receiptId, number } = await createReceipt(actor, {
				supplierId,
				receivedOn: '2026-12-09',
				note: '',
				lines: [
					{ itemId: tablet.itemId, itemUnitId: boxId, qty: 2, expiresOn: '2027-12-31' },
					{ itemId: gauze.itemId, itemUnitId: gauze.baseItemUnitId, qty: 30, expiresOn: '' }
				]
			});
			expect(number).toMatch(/^PN-CAM-\d{8}-\d{4}$/);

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

describe('kolom pelaku pemasok (D-77)', () => {
	it('mencatat pembuat dan pengubah terakhir pemasok', async () => {
		await withRollback(async (tx) => {
			const { actor } = await setup(tx);
			const editorId = await insertTestUser(tx);
			const editor: Actor = { ...actor, userId: editorId };
			const name = `PT PELAKU ${crypto.randomUUID().slice(0, 8)}`;
			await createSupplier(actor, { name, phone: '', address: '' }, { requestId: 'test' });
			const selectSupplier = () =>
				tx
					.select({
						id: suppliers.id,
						createdBy: suppliers.createdBy,
						updatedBy: suppliers.updatedBy,
						updatedAt: suppliers.updatedAt
					})
					.from(suppliers)
					.where(eq(suppliers.name, name));

			const [created] = await selectSupplier();
			if (!created) throw new Error('Pemasok uji tidak tersimpan');
			expect(created).toMatchObject({ createdBy: actor.userId, updatedBy: null, updatedAt: null });

			await updateSupplier(
				editor,
				created.id,
				{ name, phone: '0812', address: '' },
				{ requestId: 'test' }
			);
			const [edited] = await selectSupplier();
			expect(edited?.updatedBy).toBe(editorId);
			expect(edited?.updatedAt).toBeInstanceOf(Date);

			await setSupplierActive(actor, created.id, false, { requestId: 'test' });
			expect((await selectSupplier())[0]?.updatedBy).toBe(actor.userId);
		});
	});
});

describe('listReceipts', () => {
	it('menjumlah barang per satuan dasar: 2 box (200 tablet) dan 50 tablet menjadi 250 tablet', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, tablet, gauze } = await setup(tx);
			const [, boxId] = tablet.conversionItemUnitIds;
			if (boxId === undefined) throw new Error('Satuan box tidak terbentuk');
			const { id } = await createReceipt(actor, {
				supplierId,
				receivedOn: '2026-12-09',
				note: '',
				lines: [
					{ itemId: tablet.itemId, itemUnitId: boxId, qty: 2, expiresOn: '2027-12-31' },
					{
						itemId: tablet.itemId,
						itemUnitId: tablet.baseItemUnitId,
						qty: 50,
						expiresOn: '2028-01-31'
					},
					{ itemId: gauze.itemId, itemUnitId: gauze.baseItemUnitId, qty: 30, expiresOn: '' }
				]
			});

			const unitRows = await tx
				.select({ id: units.id, name: units.name })
				.from(units)
				.where(inArray(units.id, [tablet.baseUnitId, gauze.baseUnitId]));
			const nameOf = (unitId: number) => unitRows.find((unit) => unit.id === unitId)?.name;
			const { receipts } = await listReceipts({ search: 'PEMASOK', ...TEST_LIST });
			const quantities = receipts.find((receipt) => receipt.id === id)?.quantities ?? [];
			expect([...quantities].sort((a, b) => b.qty - a.qty)).toEqual([
				{ unitName: nameOf(tablet.baseUnitId), qty: 250 },
				{ unitName: nameOf(gauze.baseUnitId), qty: 30 }
			]);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 penerimaan', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId } = await setup(tx);
			const insert = () =>
				repository.insertReceipt(tx, {
					number: testDocumentNumber(),
					supplierId,
					receivedOn: '2026-12-09',
					note: null,
					createdBy: actor.userId,
					createdAt: new Date()
				});
			await insert();
			const single = await countQueries(() => listReceipts({ search: 'PEMASOK', ...TEST_LIST }));
			await Promise.all(Array.from({ length: 49 }, insert));
			const many = await countQueries(() => listReceipts({ search: 'PEMASOK', ...TEST_LIST }));

			expect(many).toBe(single);
		});
	});
});
