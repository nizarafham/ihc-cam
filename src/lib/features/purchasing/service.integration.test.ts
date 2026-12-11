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
import { ConflictError, ValidationError } from '#lib/server/errors.ts';
import * as repository from './repository.server.ts';
import type { ReceiptInput } from './schema.ts';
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

describe('createReceipt (D-49, D-50)', () => {
	it('menambah ledger gudang dengan harga beli, batch, dan kedaluwarsa (AC-INV-03, AC-INV-06)', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, tablet, gauze } = await setup(tx);
			const [, boxId] = tablet.conversionItemUnitIds;
			if (boxId === undefined) throw new Error('Satuan box tidak terbentuk');

			const receiptId = await createReceipt(actor, {
				supplierId,
				invoiceNumber: 'INV-001',
				receivedOn: '2026-12-09',
				note: '',
				lines: [
					{
						itemId: tablet.itemId,
						itemUnitId: boxId,
						qty: 2,
						batchNumber: 'B-01',
						expiresOn: '2027-12-31',
						unitPrice: 150_000.5
					},
					{
						itemId: gauze.itemId,
						itemUnitId: gauze.baseItemUnitId,
						qty: 30,
						batchNumber: '',
						expiresOn: '',
						unitPrice: 2_000
					}
				]
			});

			const warehouseId = await requireWarehouseId(tx);
			expect(await ledgerOf(tx, receiptId)).toEqual([
				{ locationId: warehouseId, itemId: tablet.itemId, qtyDelta: 200 },
				{ locationId: warehouseId, itemId: gauze.itemId, qtyDelta: 30 }
			]);
			const { lines, totalCents } = await getReceipt(receiptId);
			expect(
				lines.map((line) => ({
					batchNumber: line.batchNumber,
					expiresOn: line.expiresOn,
					unitPrice: line.unitPrice,
					qtyBase: line.qtyBase
				}))
			).toEqual([
				{ batchNumber: 'B-01', expiresOn: '2027-12-31', unitPrice: '150000.50', qtyBase: 200 },
				{ batchNumber: '', expiresOn: null, unitPrice: '2000.00', qtyBase: 30 }
			]);
			expect(totalCents).toBe(2 * 15_000_050 + 30 * 200_000);
		});
	});

	it('menolak faktur ganda dari pemasok yang sama tanpa menambah stok', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, gauze } = await setup(tx);
			const input: ReceiptInput = {
				supplierId,
				invoiceNumber: 'INV-GANDA',
				receivedOn: '2026-12-09',
				note: '',
				lines: [
					{
						itemId: gauze.itemId,
						itemUnitId: gauze.baseItemUnitId,
						qty: 10,
						batchNumber: '',
						expiresOn: '',
						unitPrice: 1_000
					}
				]
			};
			const firstId = await createReceipt(actor, input);

			await expect(createReceipt(actor, input)).rejects.toBeInstanceOf(ConflictError);
			const rows = await tx
				.select({ id: inventoryLedger.id })
				.from(inventoryLedger)
				.where(eq(inventoryLedger.itemId, gauze.itemId));
			expect(rows).toHaveLength(1);
			expect(firstId).toBeGreaterThan(0);
		});
	});

	it('mewajibkan batch dan kedaluwarsa untuk item wajib batch (D-48)', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId, tablet } = await setup(tx);

			await expect(
				createReceipt(actor, {
					supplierId,
					invoiceNumber: 'INV-TANPA-BATCH',
					receivedOn: '2026-12-09',
					note: '',
					lines: [
						{
							itemId: tablet.itemId,
							itemUnitId: tablet.baseItemUnitId,
							qty: 10,
							batchNumber: '',
							expiresOn: '',
							unitPrice: 500
						}
					]
				})
			).rejects.toBeInstanceOf(ValidationError);
		});
	});
});

describe('listReceipts', () => {
	it('memakai jumlah query yang sama untuk 1 dan 50 penerimaan', async () => {
		await withRollback(async (tx) => {
			const { actor, supplierId } = await setup(tx);
			const insert = (invoiceNumber: string) =>
				repository.insertReceipt(tx, {
					supplierId,
					invoiceNumber,
					receivedOn: '2026-12-09',
					note: null,
					createdBy: actor.userId
				});
			await insert('Q-0');
			const single = await countQueries(() => listReceipts({ search: 'Q-', ...TEST_LIST }));
			await Promise.all(Array.from({ length: 49 }, (_, index) => insert(`Q-${index + 1}`)));
			const many = await countQueries(() => listReceipts({ search: 'Q-', ...TEST_LIST }));

			expect(many).toBe(single);
		});
	});
});
