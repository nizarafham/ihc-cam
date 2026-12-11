import { eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import type { Tx } from '#lib/server/db/create-db.ts';
import { inventoryBalances, inventoryLedger } from '#lib/server/db/schema/index.ts';
import { insertTestClinic, insertTestItem, insertTestUser } from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { ValidationError } from '#lib/server/errors.ts';
import { resolveBatch, resolveBatches } from './batch.server.ts';
import { LEDGER_TXN_TYPE, NO_BATCH, type LedgerTxnType } from './constants.ts';
import { postLedger, type LedgerEntry } from './ledger.server.ts';
import { requireWarehouseId } from './location.server.ts';

type Move = { locationId: number; batchId: number; qtyDelta: number; txnType: LedgerTxnType };

async function setup(tx: Tx) {
	const actorUserId = await insertTestUser(tx);
	const { itemId } = await insertTestItem(tx);
	const [warehouseId, clinic] = await Promise.all([
		requireWarehouseId(tx),
		insertTestClinic(tx, 'TEST-LEDGER')
	]);
	const batchId = await resolveBatch(tx, {
		item: { id: itemId, requiresBatch: false },
		batchNumber: NO_BATCH,
		expiresOn: null
	});
	const entry = (move: Move): LedgerEntry => ({
		...move,
		itemId,
		referenceType: null,
		referenceId: null,
		reason: 'test',
		actorUserId
	});
	return { itemId, warehouseId, clinicId: clinic.locationId, batchId, actorUserId, entry };
}

// Saldo per (lokasi, item, batch) dibandingkan dengan hitung ulang SUM ledger.
async function balancesAndLedgerSums(tx: Tx, itemId: number) {
	const [balances, sums] = await Promise.all([
		tx
			.select({
				locationId: inventoryBalances.locationId,
				batchId: inventoryBalances.batchId,
				qty: inventoryBalances.qty
			})
			.from(inventoryBalances)
			.where(eq(inventoryBalances.itemId, itemId))
			.orderBy(inventoryBalances.locationId, inventoryBalances.batchId),
		tx
			.select({
				locationId: inventoryLedger.locationId,
				batchId: inventoryLedger.batchId,
				qty: sql<number>`cast(sum(${inventoryLedger.qtyDelta}) as signed)`.mapWith(Number)
			})
			.from(inventoryLedger)
			.where(eq(inventoryLedger.itemId, itemId))
			.groupBy(inventoryLedger.locationId, inventoryLedger.batchId)
			.orderBy(inventoryLedger.locationId, inventoryLedger.batchId)
	]);
	return { balances, sums };
}

describe('postLedger (BR-018)', () => {
	it('saldo selalu sama dengan SUM ledger setelah operasi campuran (AC-INV-01)', async () => {
		await withRollback(async (tx) => {
			const { itemId, warehouseId, clinicId, batchId, entry } = await setup(tx);

			await postLedger(tx, [
				entry({
					locationId: warehouseId,
					batchId,
					qtyDelta: 100,
					txnType: LEDGER_TXN_TYPE.OPENING_BALANCE
				})
			]);
			await postLedger(tx, [
				entry({
					locationId: warehouseId,
					batchId,
					qtyDelta: -30,
					txnType: LEDGER_TXN_TYPE.ADJUSTMENT
				}),
				entry({
					locationId: warehouseId,
					batchId,
					qtyDelta: -50,
					txnType: LEDGER_TXN_TYPE.REQUEST_SHIP_OUT
				})
			]);
			await postLedger(tx, [
				entry({
					locationId: clinicId,
					batchId,
					qtyDelta: 48,
					txnType: LEDGER_TXN_TYPE.REQUEST_RECEIVE_IN
				})
			]);
			await postLedger(tx, [
				entry({ locationId: clinicId, batchId, qtyDelta: -8, txnType: LEDGER_TXN_TYPE.RETURN_OUT }),
				entry({ locationId: warehouseId, batchId, qtyDelta: 8, txnType: LEDGER_TXN_TYPE.RETURN_IN })
			]);

			const { balances, sums } = await balancesAndLedgerSums(tx, itemId);
			expect(balances).toEqual(sums);
			expect(balances.map((row) => row.qty)).toEqual(warehouseId < clinicId ? [28, 40] : [40, 28]);
		});
	});

	it('menolak saldo minus dan membatalkan seluruh transaksi (D-52)', async () => {
		await withRollback(async (tx) => {
			const { itemId, warehouseId, clinicId, batchId, entry } = await setup(tx);

			const attempt = tx.transaction(async (inner) => {
				await postLedger(inner, [
					entry({
						locationId: warehouseId,
						batchId,
						qtyDelta: 5,
						txnType: LEDGER_TXN_TYPE.OPENING_BALANCE
					})
				]);
				await postLedger(inner, [
					entry({
						locationId: clinicId,
						batchId,
						qtyDelta: -1,
						txnType: LEDGER_TXN_TYPE.ADJUSTMENT
					})
				]);
			});

			await expect(attempt).rejects.toBeInstanceOf(ValidationError);
			const rows = await tx
				.select({ id: inventoryLedger.id })
				.from(inventoryLedger)
				.where(eq(inventoryLedger.itemId, itemId));
			expect(rows).toEqual([]);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 entri', async () => {
		await withRollback(async (tx) => {
			const actorUserId = await insertTestUser(tx);
			const { itemId } = await insertTestItem(tx, { requiresBatch: true });
			const warehouseId = await requireWarehouseId(tx);
			const batches = await resolveBatches(
				tx,
				Array.from({ length: 50 }, (_, index) => ({
					item: { id: itemId, requiresBatch: true },
					batchNumber: `B-${index}`,
					expiresOn: '2030-01-01'
				}))
			);
			const entries = batches.map(({ batchId }): LedgerEntry => ({
				locationId: warehouseId,
				itemId,
				batchId,
				qtyDelta: 10,
				txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
				referenceType: null,
				referenceId: null,
				reason: 'test',
				actorUserId
			}));

			const single = await countQueries(() => postLedger(tx, entries.slice(0, 1)));
			const many = await countQueries(() => postLedger(tx, entries));

			expect(many).toBe(single);
		});
	});
});
