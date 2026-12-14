import { and, eq, sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { resolveBatch } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE, REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { inventoryLedger, stockReturns } from '#lib/server/db/schema/index.ts';
import {
	insertTestClinic,
	insertTestItem,
	insertTestUser,
	TEST_LIST
} from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { canTransition, STOCK_RETURN_STATUS } from './constants.ts';
import {
	getReturn,
	listReturns,
	receiveReturn,
	sendReturn,
	type ReturnListQuery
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

// Klinik punya 30 unit satu batch.
async function setup(tx: Tx, companyId: string) {
	const [pharmacist, nurse] = await Promise.all([
		actorWith(tx, ROLE.CAM_PHARMACIST),
		actorWith(tx, ROLE.CLINIC_STAFF, companyId)
	]);
	const clinic = await insertTestClinic(tx, companyId);
	const { itemId } = await insertTestItem(tx, { requiresBatch: true });
	const batchId = await resolveBatch(tx, {
		item: { id: itemId, requiresBatch: true },
		batchNumber: 'R-01',
		expiresOn: '2030-01-31'
	});
	await postLedger(tx, [
		{
			locationId: clinic.locationId,
			itemId,
			batchId,
			qtyDelta: 30,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'stok awal test',
			actorUserId: pharmacist.userId
		}
	]);
	return { pharmacist, nurse, clinic, itemId, batchId };
}

async function ledgerSum(tx: Tx, returnId: number, locationId: number) {
	const [row] = await tx
		.select({
			qty: sql<number>`cast(coalesce(sum(${inventoryLedger.qtyDelta}), 0) as signed)`.mapWith(
				Number
			)
		})
		.from(inventoryLedger)
		.where(
			and(
				eq(inventoryLedger.referenceType, REFERENCE_TYPE.STOCK_RETURN),
				eq(inventoryLedger.referenceId, returnId),
				eq(inventoryLedger.locationId, locationId)
			)
		);
	return row?.qty ?? 0;
}

describe('peta transisi retur', () => {
	it('hanya Dikirim → Diterima', () => {
		expect(canTransition(STOCK_RETURN_STATUS.SENT, STOCK_RETURN_STATUS.RECEIVED)).toBe(true);
		expect(canTransition(STOCK_RETURN_STATUS.RECEIVED, STOCK_RETURN_STATUS.SENT)).toBe(false);
	});
});

describe('retur klinik ke gudang (D-56)', () => {
	it('kirim 10 terima 9: klinik −10, gudang +9, kurang terima tercatat per baris', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RT-ALUR');
			const { id: returnId, number } = await sendReturn(
				s.nurse,
				{
					locationId: s.clinic.locationId,
					reason: 'Kelebihan stok',
					lines: [{ itemId: s.itemId, batchId: s.batchId, qty: 10 }]
				},
				context
			);
			expect(number).toMatch(new RegExp(`^RT-${s.clinic.code}-\\d{8}-0001$`));
			const { lines } = await getReturn(s.pharmacist, returnId);

			await receiveReturn(
				s.pharmacist,
				returnId,
				{ lines: lines.map((line) => ({ lineId: line.id, qtyReceivedBase: 9 })) },
				context
			);

			const warehouseId = await requireWarehouseId(tx);
			expect(await ledgerSum(tx, returnId, s.clinic.locationId)).toBe(-10);
			expect(await ledgerSum(tx, returnId, warehouseId)).toBe(9);
			const after = await getReturn(s.nurse, returnId);
			expect({
				status: after.stockReturn.status,
				lines: after.lines.map((line) => [line.qtySentBase, line.qtyReceivedBase])
			}).toEqual({ status: STOCK_RETURN_STATUS.RECEIVED, lines: [[10, 9]] });
			await expect(
				receiveReturn(
					s.pharmacist,
					returnId,
					{ lines: lines.map((line) => ({ lineId: line.id, qtyReceivedBase: 9 })) },
					context
				)
			).rejects.toBeInstanceOf(ConflictError);
		});
	});

	it('menolak retur melebihi saldo klinik (D-52)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RT-LEBIH');

			await expect(
				sendReturn(
					s.nurse,
					{
						locationId: s.clinic.locationId,
						reason: 'Kelebihan stok',
						lines: [{ itemId: s.itemId, batchId: s.batchId, qty: 31 }]
					},
					context
				)
			).rejects.toBeInstanceOf(ValidationError);
		});
	});

	it('menjawab 404 untuk perawat klinik lain (ERR-17)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RT-SATU');
			const otherNurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-RT-DUA');
			await insertTestClinic(tx, 'TEST-RT-DUA');
			const { id: returnId } = await sendReturn(
				s.nurse,
				{
					locationId: s.clinic.locationId,
					reason: 'Kelebihan stok',
					lines: [{ itemId: s.itemId, batchId: s.batchId, qty: 5 }]
				},
				context
			);

			await expect(getReturn(otherNurse, returnId)).rejects.toBeInstanceOf(NotFoundError);
			await expect(
				sendReturn(
					otherNurse,
					{
						locationId: s.clinic.locationId,
						reason: 'Coba',
						lines: [{ itemId: s.itemId, batchId: s.batchId, qty: 1 }]
					},
					context
				)
			).rejects.toBeInstanceOf(NotFoundError);
		});
	});
});

describe('listReturns', () => {
	const ALL_RETURNS: ReturnListQuery = { ...TEST_LIST, status: null, search: '', companyId: null };

	it('disaring per IHC dan bagian nomor retur', async () => {
		await withRollback(async (tx) => {
			const pharmacist = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const [satu, dua] = await Promise.all([
				insertTestClinic(tx, 'TEST-RT-F1'),
				insertTestClinic(tx, 'TEST-RT-F2')
			]);
			const prefix = `RT-${crypto.randomUUID().slice(0, 8)}`;
			await tx.insert(stockReturns).values(
				[satu, dua, dua].map((clinic, index) => ({
					number: `${prefix}-${index + 1}`,
					locationId: clinic.locationId,
					status: STOCK_RETURN_STATUS.SENT,
					reason: 'test',
					sentBy: pharmacist.userId
				}))
			);
			const numbersOf = async (query: Partial<typeof ALL_RETURNS>) => {
				const result = await listReturns(pharmacist, { ...ALL_RETURNS, ...query });
				expect(result.total).toBe(result.returns.length);
				return result.returns.map((row) => row.number).sort();
			};

			expect(await numbersOf({ search: prefix })).toHaveLength(3);
			expect(await numbersOf({ search: prefix, companyId: 'TEST-RT-F1' })).toEqual([`${prefix}-1`]);
			expect(await numbersOf({ search: `${prefix}-3` })).toEqual([`${prefix}-3`]);
		});
	});
});
