import { and, eq, inArray, sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ENCOUNTER_STATUS, OUTCOME } from '#lib/features/encounter/constants.ts';
import { finishEncounter, moveEncounter } from '#lib/features/encounter/status.server.ts';
import { registerAndStartVisit } from '#lib/features/encounter/service.server.ts';
import { resolveBatches } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE, REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import { recordReceipt } from '#lib/features/purchasing/receipt.server.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	auditLogs,
	clinics,
	dispensingBatches,
	dispensings,
	encounterEvents,
	ihcEncounters,
	inventoryBalances,
	inventoryBatches,
	inventoryItems,
	inventoryLedger,
	inventoryLocations,
	itemUnits,
	patients,
	suppliers,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import { insertTestActor, insertTestClinic, insertTestItem } from '#lib/server/db/test/fixtures.ts';
import { testDb, withRollback } from '#lib/server/db/test/test-db.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import {
	cancelDispensing,
	dispense,
	listDispensableItems,
	listDispensings
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const FINISH = { outcome: OUTCOME.DISCHARGED, closingNote: 'Selesai', dueOn: '' };

// Klinik punya batch LAMA 5 dan BARU 20, dan satu kunjungan yang sedang ditangani perawat.
async function setup(tx: Tx, companyId = 'CMP-DSP') {
	const clinic = await insertTestClinic(tx, companyId);
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, companyId);
	const item = await insertTestItem(tx, { requiresBatch: true, conversions: [10] });
	const batchOf = (batchNumber: string, expiresOn: string) => ({
		item: { id: item.itemId, requiresBatch: true },
		batchNumber,
		expiresOn
	});
	const [oldBatch, newBatch, expired] = await resolveBatches(tx, [
		batchOf('LAMA', '2030-01-31'),
		batchOf('BARU', '2030-06-30'),
		batchOf('KEDALUWARSA', '2020-01-31')
	]);
	if (!oldBatch || !newBatch || !expired) throw new Error('Batch tidak terbentuk');
	await postLedger(
		tx,
		[
			{ batchId: oldBatch.batchId, qty: 5 },
			{ batchId: newBatch.batchId, qty: 20 },
			{ batchId: expired.batchId, qty: 50 }
		].map((stock) => ({
			locationId: clinic.locationId,
			itemId: item.itemId,
			batchId: stock.batchId,
			qtyDelta: stock.qty,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'stok awal test',
			actorUserId: nurse.userId
		}))
	);
	const encounterId = await registerAndStartVisit(
		nurse,
		patientSchema.parse({
			companyId,
			name: 'PASIEN OBAT',
			birthDate: '1991-02-03',
			sex: 'FEMALE'
		}),
		context
	);
	const [stripId] = item.conversionItemUnitIds;
	if (stripId === undefined) throw new Error('Satuan strip tidak terbentuk');
	return {
		clinic,
		nurse,
		item,
		stripId,
		encounterId,
		oldBatchId: oldBatch.batchId,
		newBatchId: newBatch.batchId
	};
}

type Setup = Awaited<ReturnType<typeof setup>>;

const give = (s: Setup, qty: number) =>
	dispense(
		s.nurse,
		s.encounterId,
		{ itemId: s.item.itemId, itemUnitId: s.item.baseItemUnitId, qty, instructions: '3x1' },
		context
	);

async function balancesOf(tx: Tx, s: Setup) {
	const rows = await tx
		.select({ batchId: inventoryBalances.batchId, qty: inventoryBalances.qty })
		.from(inventoryBalances)
		.where(inArray(inventoryBalances.batchId, [s.oldBatchId, s.newBatchId]));
	const qtyOf = (batchId: number) => rows.find((row) => row.batchId === batchId)?.qty;
	return { old: qtyOf(s.oldBatchId), new: qtyOf(s.newBatchId) };
}

async function onlyDispensing(s: Setup) {
	const [row] = await listDispensings(s.encounterId);
	if (!row) throw new Error('Pemberian obat tidak tercatat');
	return row;
}

describe('pemberian obat (D-68)', () => {
	it('mengurangi stok klinik dari batch yang kedaluwarsa lebih dulu (AC-23, AC-INV-04)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await give(s, 8);
			expect(await balancesOf(tx, s)).toEqual({ old: 0, new: 17 });

			const row = await onlyDispensing(s);
			expect(row).toMatchObject({ qty: 8, instructions: '3x1', cancelledAt: null });
			const ledger = await tx
				.select({ qty: inventoryLedger.qtyDelta, txnType: inventoryLedger.txnType })
				.from(inventoryLedger)
				.where(
					and(
						eq(inventoryLedger.referenceType, REFERENCE_TYPE.DISPENSING),
						eq(inventoryLedger.referenceId, row.id)
					)
				);
			expect(ledger).toEqual([
				{ qty: -5, txnType: 'DISPENSE_OUT' },
				{ qty: -3, txnType: 'DISPENSE_OUT' }
			]);
		});
	});

	it('satuan konversi dihitung ke satuan dasar (AC-INV-06)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const input = { itemId: s.item.itemId, itemUnitId: s.stripId, qty: 2, instructions: '' };
			await dispense(s.nurse, s.encounterId, input, context);
			expect(await balancesOf(tx, s)).toEqual({ old: 0, new: 5 });
		});
	});

	it('stok kurang ditolak tanpa mengubah apa pun, batch kedaluwarsa tidak dihitung (AC-24)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await expect(give(s, 26)).rejects.toThrow(ValidationError);
			expect(await balancesOf(tx, s)).toEqual({ old: 5, new: 20 });
			expect(await listDispensings(s.encounterId)).toEqual([]);
		});
	});

	it('daftar item hanya berisi yang ada stoknya di klinik', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const empty = await insertTestItem(tx);
			const items = await listDispensableItems(s.clinic.clinicId);
			expect(items.find((item) => item.id === s.item.itemId)?.available).toBe(25);
			expect(items.some((item) => item.id === empty.itemId)).toBe(false);
		});
	});

	it('menyimpan harga beli terakhir batch, dan kosong untuk batch dari stok awal (D-49)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await tx.insert(suppliers).values({ name: 'PT PEMASOK DISPENSING' });
			const [supplier] = await tx
				.select({ id: suppliers.id })
				.from(suppliers)
				.where(eq(suppliers.name, 'PT PEMASOK DISPENSING'));
			if (!supplier) throw new Error('Pemasok tidak terbentuk');
			const receive = (invoiceNumber: string, unitPrice: number) =>
				recordReceipt(tx, s.nurse.userId, {
					supplierId: supplier.id,
					invoiceNumber,
					receivedOn: '2026-12-01',
					note: '',
					lines: [
						{
							itemId: s.item.itemId,
							itemUnitId: s.stripId,
							qty: 1,
							batchNumber: 'LAMA',
							expiresOn: '2030-01-31',
							unitPrice
						}
					]
				});
			await receive('INV-1', 5000);
			await receive('INV-2', 7500.5);

			await give(s, 6);
			const rows = await tx
				.select({
					batchId: dispensingBatches.batchId,
					price: dispensingBatches.purchaseUnitPrice,
					factor: dispensingBatches.purchaseUnitFactor
				})
				.from(dispensingBatches)
				.orderBy(dispensingBatches.id);
			expect(rows).toEqual([
				{ batchId: s.oldBatchId, price: '7500.50', factor: 10 },
				{ batchId: s.newBatchId, price: null, factor: null }
			]);
		});
	});
});

describe('pembatalan pemberian obat (AC-INV-05)', () => {
	it('mengembalikan stok ke batch asal, baris lama tetap ada, dan hanya bisa sekali', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await give(s, 8);
			const { id } = await onlyDispensing(s);
			const input = { dispensingId: id, reason: 'Salah obat' };
			await cancelDispensing(s.nurse, s.encounterId, input, context);

			expect(await balancesOf(tx, s)).toEqual({ old: 5, new: 20 });
			const row = await onlyDispensing(s);
			expect(row).toMatchObject({ id, cancelReason: 'Salah obat' });
			await expect(cancelDispensing(s.nurse, s.encounterId, input, context)).rejects.toThrow(
				ConflictError
			);
			expect(await balancesOf(tx, s)).toEqual({ old: 5, new: 20 });
		});
	});

	it('kunjungan selesai tidak menerima pemberian atau pembatalan obat', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await give(s, 1);
			const { id } = await onlyDispensing(s);
			await finishEncounter(s.nurse, s.encounterId, FINISH, context);
			await expect(give(s, 1)).rejects.toThrow(ConflictError);
			await expect(
				cancelDispensing(s.nurse, s.encounterId, { dispensingId: id, reason: 'x' }, context)
			).rejects.toThrow(ConflictError);
		});
	});

	it('kunjungan tidak bisa dibatalkan selama ada obat yang belum dibatalkan', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			await give(s, 1);
			const cancelVisit = () =>
				moveEncounter(
					s.nurse,
					s.encounterId,
					{ to: ENCOUNTER_STATUS.CANCELLED, reason: 'Pasien pergi' },
					context
				);
			await expect(cancelVisit()).rejects.toThrow(/Batalkan pemberian obatnya/);
			const { id } = await onlyDispensing(s);
			const input = { dispensingId: id, reason: 'Pasien pergi' };
			await cancelDispensing(s.nurse, s.encounterId, input, context);
			await cancelVisit();
			const [row] = await tx
				.select({ status: ihcEncounters.status })
				.from(ihcEncounters)
				.where(eq(ihcEncounters.id, s.encounterId));
			expect(row?.status).toBe(ENCOUNTER_STATUS.CANCELLED);
		});
	});

	it('perawat klinik lain mendapat 404', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx);
			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			await expect(give({ ...s, nurse: outsider }, 1)).rejects.toThrow(NotFoundError);
		});
	});
});

describe('konkurensi', () => {
	// Transaksi nyata (bukan rollback), jadi data dibersihkan di akhir.
	it('memberi obat dan menyelesaikan kunjungan bersamaan tidak meninggalkan obat di luar kunjungan', async () => {
		const s = await testDb.transaction(async (tx) => setupCommitted(tx));
		try {
			const visit = await registerAndStartVisit(
				s.nurse,
				patientSchema.parse({
					companyId: s.companyId,
					name: 'PASIEN KONKUREN',
					birthDate: '1991-02-03',
					sex: 'FEMALE'
				}),
				context
			);
			const unit = { itemId: s.item.itemId, itemUnitId: s.item.baseItemUnitId };
			const [given, finished] = await Promise.allSettled([
				dispense(s.nurse, visit, { ...unit, qty: 4, instructions: '' }, context),
				finishEncounter(s.nurse, visit, FINISH, context)
			]);
			expect(finished.status).toBe('fulfilled');
			const [balance] = await testDb
				.select({ qty: sql<number>`sum(${inventoryBalances.qty})`.mapWith(Number) })
				.from(inventoryBalances)
				.where(eq(inventoryBalances.itemId, s.item.itemId));
			const rows = await listDispensings(visit);
			expect(rows).toHaveLength(given.status === 'fulfilled' ? 1 : 0);
			expect(balance?.qty).toBe(given.status === 'fulfilled' ? 6 : 10);

			await expect(
				dispense(s.nurse, visit, { ...unit, qty: 1, instructions: '' }, context)
			).rejects.toThrow(ConflictError);
		} finally {
			await cleanup(s);
		}
	});
});

async function setupCommitted(tx: Tx) {
	const companyId = 'CMP-DSP-KONKUREN';
	const clinic = await insertTestClinic(tx, companyId);
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, companyId);
	const item = await insertTestItem(tx);
	const [batch] = await resolveBatches(tx, [
		{ item: { id: item.itemId, requiresBatch: false }, batchNumber: '', expiresOn: null }
	]);
	if (!batch) throw new Error('Batch tidak terbentuk');
	await postLedger(tx, [
		{
			locationId: clinic.locationId,
			itemId: item.itemId,
			batchId: batch.batchId,
			qtyDelta: 10,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'stok awal test',
			actorUserId: nurse.userId
		}
	]);
	return { companyId, clinic, nurse, item };
}

async function cleanup(s: Awaited<ReturnType<typeof setupCommitted>>) {
	const { itemId } = s.item;
	await testDb.transaction(async (tx) => {
		const encounterIds = (
			await tx
				.select({ id: ihcEncounters.id })
				.from(ihcEncounters)
				.where(eq(ihcEncounters.companyId, s.companyId))
		).map((row) => row.id);
		const dispensingIds = (
			await tx
				.select({ id: dispensings.id })
				.from(dispensings)
				.where(eq(dispensings.itemId, itemId))
		).map((row) => row.id);
		const unitIds = (
			await tx.select({ id: itemUnits.unitId }).from(itemUnits).where(eq(itemUnits.itemId, itemId))
		).map((row) => row.id);
		await tx.delete(auditLogs).where(eq(auditLogs.actorUserId, s.nurse.userId));
		await tx.delete(inventoryLedger).where(eq(inventoryLedger.itemId, itemId));
		await tx.delete(inventoryBalances).where(eq(inventoryBalances.itemId, itemId));
		if (dispensingIds.length > 0) {
			await tx
				.delete(dispensingBatches)
				.where(inArray(dispensingBatches.dispensingId, dispensingIds));
			await tx.delete(dispensings).where(inArray(dispensings.id, dispensingIds));
		}
		if (encounterIds.length > 0) {
			await tx.delete(encounterEvents).where(inArray(encounterEvents.encounterId, encounterIds));
			await tx.delete(ihcEncounters).where(inArray(ihcEncounters.id, encounterIds));
		}
		await tx.delete(patients).where(eq(patients.companyId, s.companyId));
		await tx.delete(inventoryBatches).where(eq(inventoryBatches.itemId, itemId));
		await tx.delete(itemUnits).where(eq(itemUnits.itemId, itemId));
		await tx.delete(inventoryItems).where(eq(inventoryItems.id, itemId));
		await tx.delete(units).where(inArray(units.id, unitIds));
		await tx.delete(inventoryLocations).where(eq(inventoryLocations.id, s.clinic.locationId));
		await tx.delete(clinics).where(eq(clinics.id, s.clinic.clinicId));
		await tx.delete(user).where(eq(user.id, s.nurse.userId));
	});
}
