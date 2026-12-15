import { and, eq, inArray, sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { resolveBatches } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE, REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	auditLogs,
	clinics,
	documentCounters,
	companyItemPrices,
	inventoryBalances,
	inventoryBatches,
	inventoryItems,
	inventoryLedger,
	inventoryLocations,
	itemUnits,
	notifications,
	stockRequestItems,
	stockRequests,
	stockRequestShipments,
	units,
	user
} from '#lib/server/db/schema/index.ts';
import {
	insertTestClinic,
	insertTestItem,
	insertTestUser,
	TEST_LIST,
	testDocumentNumber
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, testDb, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { REVIEW_DECISION, STOCK_REQUEST_STATUS } from './constants.ts';
import {
	createRequest,
	getRequest,
	getShipmentPlan,
	listRequests,
	receiveRequest,
	reviewRequest,
	shipRequest,
	type RequestListQuery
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

// Gudang berisi dua batch: B-LAMA (60, kedaluwarsa lebih dulu) dan B-BARU (100).
// Harga item untuk perusahaan klinik: Rp1.500 per tablet (D-72).
async function setup(tx: Tx, companyId: string) {
	const [pharmacist, nurse] = await Promise.all([
		actorWith(tx, ROLE.CAM_PHARMACIST),
		actorWith(tx, ROLE.CLINIC_STAFF, companyId)
	]);
	const clinic = await insertTestClinic(tx, companyId);
	const item = await insertTestItem(tx, { requiresBatch: true, conversions: [10] });
	const warehouseId = await requireWarehouseId(tx);
	const [oldBatch, newBatch] = await resolveBatches(tx, [
		{
			item: { id: item.itemId, requiresBatch: true },
			batchNumber: 'B-LAMA',
			expiresOn: '2030-01-31'
		},
		{
			item: { id: item.itemId, requiresBatch: true },
			batchNumber: 'B-BARU',
			expiresOn: '2030-06-30'
		}
	]);
	if (!oldBatch || !newBatch) throw new Error('Batch tidak terbentuk');
	await postLedger(
		tx,
		[
			{ batchId: oldBatch.batchId, qty: 60 },
			{ batchId: newBatch.batchId, qty: 100 }
		].map((stock) => ({
			locationId: warehouseId,
			itemId: item.itemId,
			batchId: stock.batchId,
			qtyDelta: stock.qty,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'stok awal test',
			actorUserId: pharmacist.userId
		}))
	);
	await tx.insert(companyItemPrices).values({
		companyId,
		itemId: item.itemId,
		unitPrice: '1500.00',
		createdBy: pharmacist.userId
	});
	const [stripId] = item.conversionItemUnitIds;
	if (stripId === undefined) throw new Error('Satuan strip tidak terbentuk');
	return {
		pharmacist,
		nurse,
		clinic,
		item,
		stripId,
		warehouseId,
		oldBatchId: oldBatch.batchId,
		newBatchId: newBatch.batchId
	};
}

type Setup = Awaited<ReturnType<typeof setup>>;

// Perawat meminta 10 strip = 100 tablet.
async function submit(s: Setup) {
	const { id } = await createRequest(
		s.nurse,
		{
			locationId: s.clinic.locationId,
			note: '',
			lines: [{ itemId: s.item.itemId, itemUnitId: s.stripId, qty: 10 }]
		},
		context
	);
	return id;
}

async function requestItemIdOf(requestId: number, actor: Actor) {
	const { items } = await getRequest(actor, requestId);
	const [item] = items;
	if (!item) throw new Error('Item permintaan tidak ada');
	return item.id;
}

async function ledgerSum(tx: Tx, requestId: number, locationId: number) {
	const [row] = await tx
		.select({
			qty: sql<number>`cast(coalesce(sum(${inventoryLedger.qtyDelta}), 0) as signed)`.mapWith(
				Number
			)
		})
		.from(inventoryLedger)
		.where(
			and(
				eq(inventoryLedger.referenceType, REFERENCE_TYPE.STOCK_REQUEST),
				eq(inventoryLedger.referenceId, requestId),
				eq(inventoryLedger.locationId, locationId)
			)
		);
	return row?.qty ?? 0;
}

describe('alur permintaan stok (D-42, D-43)', () => {
	it('kirim 100 terima 98: gudang −100, klinik +98, kurang terima 2 (AC-INV-10)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RQ-ALUR');
			const requestId = await submit(s);
			const submitted = await getRequest(s.nurse, requestId);
			expect(submitted.request.number).toMatch(new RegExp(`^PS-${s.clinic.code}-\\d{8}-0001$`));
			const requestItemId = await requestItemIdOf(requestId, s.pharmacist);
			await reviewRequest(
				s.pharmacist,
				requestId,
				{
					decision: REVIEW_DECISION.APPROVE,
					reason: '',
					items: [{ requestItemId, qtyApprovedBase: 100 }]
				},
				context
			);

			const [plan] = await getShipmentPlan([
				{ id: requestItemId, itemId: s.item.itemId, qtyApprovedBase: 100 }
			]);
			expect(plan?.proposal).toEqual([
				{ batchId: s.oldBatchId, qty: 60 },
				{ batchId: s.newBatchId, qty: 40 }
			]);
			await tx.insert(companyItemPrices).values({
				companyId: 'TEST-RQ-LAIN',
				itemId: s.item.itemId,
				unitPrice: '8000.00',
				createdBy: s.pharmacist.userId
			});
			await shipRequest(
				s.pharmacist,
				requestId,
				{
					reason: '',
					lines: (plan?.proposal ?? []).map((allocation) => ({ requestItemId, ...allocation }))
				},
				context
			);

			const shipped = await getRequest(s.nurse, requestId);
			const shipments = shipped.items[0]?.shipments ?? [];
			// Klinik hanya melihat harga perusahaannya sendiri (D-72).
			expect(
				shipments.map(({ unitPriceCents, valueCents }) => ({ unitPriceCents, valueCents }))
			).toEqual([
				{ unitPriceCents: 150_000, valueCents: 60 * 150_000 },
				{ unitPriceCents: 150_000, valueCents: 40 * 150_000 }
			]);
			await receiveRequest(
				s.nurse,
				requestId,
				{
					lines: shipments.map((shipment) => ({
						shipmentId: shipment.id,
						qtyReceivedBase: shipment.batchId === s.oldBatchId ? 58 : shipment.qtyShippedBase
					}))
				},
				context
			);

			expect(await ledgerSum(tx, requestId, s.warehouseId)).toBe(-100);
			expect(await ledgerSum(tx, requestId, s.clinic.locationId)).toBe(98);
			const { request, items } = await getRequest(s.nurse, requestId);
			const received = items[0]?.shipments ?? [];
			const shortfall = received.reduce(
				(sum, shipment) => sum + shipment.qtyShippedBase - (shipment.qtyReceivedBase ?? 0),
				0
			);
			expect({ status: request.status, shortfall, shipper: request.shipperName }).toEqual({
				status: STOCK_REQUEST_STATUS.RECEIVED,
				shortfall: 2,
				shipper: 'Pengguna Test'
			});
		});
	});

	it('menolak tinjauan tanpa alasan dan status tetap Diajukan (AC-INV-11)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RQ-ALASAN');
			const requestId = await submit(s);
			const requestItemId = await requestItemIdOf(requestId, s.pharmacist);

			await expect(
				reviewRequest(
					s.pharmacist,
					requestId,
					{
						decision: REVIEW_DECISION.APPROVE,
						reason: '',
						items: [{ requestItemId, qtyApprovedBase: 50 }]
					},
					context
				)
			).rejects.toBeInstanceOf(ValidationError);
			await expect(
				reviewRequest(
					s.pharmacist,
					requestId,
					{ decision: REVIEW_DECISION.REJECT, reason: '', items: [] },
					context
				)
			).rejects.toBeInstanceOf(ValidationError);

			const { request } = await getRequest(s.pharmacist, requestId);
			expect(request.status).toBe(STOCK_REQUEST_STATUS.SUBMITTED);
		});
	});

	it('mewajibkan alasan jika batch kirim berbeda dari usulan FEFO (D-48)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RQ-FEFO');
			const requestId = await submit(s);
			const requestItemId = await requestItemIdOf(requestId, s.pharmacist);
			await reviewRequest(
				s.pharmacist,
				requestId,
				{
					decision: REVIEW_DECISION.APPROVE,
					reason: '',
					items: [{ requestItemId, qtyApprovedBase: 100 }]
				},
				context
			);
			const lines = [{ requestItemId, batchId: s.newBatchId, qty: 100 }];

			await expect(
				shipRequest(s.pharmacist, requestId, { reason: '', lines }, context)
			).rejects.toBeInstanceOf(ValidationError);
			await shipRequest(
				s.pharmacist,
				requestId,
				{ reason: 'Batch lama disimpan untuk klinik lain', lines },
				context
			);

			expect(await ledgerSum(tx, requestId, s.warehouseId)).toBe(-100);
		});
	});

	it('menolak pengiriman jika harga perusahaan belum diatur, tanpa mengubah stok (D-72)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RQ-HARGA');
			await tx.delete(companyItemPrices).where(eq(companyItemPrices.itemId, s.item.itemId));
			const requestId = await submit(s);
			const requestItemId = await requestItemIdOf(requestId, s.pharmacist);
			await reviewRequest(
				s.pharmacist,
				requestId,
				{
					decision: REVIEW_DECISION.APPROVE,
					reason: '',
					items: [{ requestItemId, qtyApprovedBase: 100 }]
				},
				context
			);
			const lines = [
				{ requestItemId, batchId: s.oldBatchId, qty: 60 },
				{ requestItemId, batchId: s.newBatchId, qty: 40 }
			];

			await expect(
				shipRequest(s.pharmacist, requestId, { reason: '', lines }, context)
			).rejects.toThrow(/Harga untuk .* belum diatur/);
			expect(await ledgerSum(tx, requestId, s.warehouseId)).toBe(0);
			const { request } = await getRequest(s.pharmacist, requestId);
			expect(request.status).toBe(STOCK_REQUEST_STATUS.APPROVED);
		});
	});

	it('menjawab 404 untuk perawat klinik lain dan Purchasing sebelum dikirim (ERR-17, D-50)', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-RQ-SATU');
			await insertTestClinic(tx, 'TEST-RQ-DUA');
			const [otherNurse, purchasing] = await Promise.all([
				actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-RQ-DUA'),
				actorWith(tx, ROLE.PURCHASING)
			]);
			const requestId = await submit(s);

			await expect(getRequest(otherNurse, requestId)).rejects.toBeInstanceOf(NotFoundError);
			await expect(getRequest(purchasing, requestId)).rejects.toBeInstanceOf(NotFoundError);
		});
	});
});

describe('konkurensi pengiriman', () => {
	it('dua pengiriman bersamaan atas stok terakhir: hanya satu yang berhasil (D-52)', async () => {
		// Transaksi nyata (bukan rollback), jadi data dibersihkan di akhir.
		const created = await testDb.transaction(async (tx) => {
			const [pharmacist, nurse] = await Promise.all([
				actorWith(tx, ROLE.CAM_PHARMACIST),
				actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-RQ-KONKUREN')
			]);
			const clinic = await insertTestClinic(tx, 'TEST-RQ-KONKUREN');
			const item = await insertTestItem(tx);
			const warehouseId = await requireWarehouseId(tx);
			const [batch] = await resolveBatches(tx, [
				{ item: { id: item.itemId, requiresBatch: false }, batchNumber: '', expiresOn: null }
			]);
			if (!batch) throw new Error('Batch tidak terbentuk');
			await tx.insert(companyItemPrices).values({
				companyId: 'TEST-RQ-KONKUREN',
				itemId: item.itemId,
				unitPrice: '1000.00',
				createdBy: pharmacist.userId
			});
			await postLedger(tx, [
				{
					locationId: warehouseId,
					itemId: item.itemId,
					batchId: batch.batchId,
					qtyDelta: 10,
					txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
					referenceType: null,
					referenceId: null,
					reason: 'stok awal test',
					actorUserId: pharmacist.userId
				}
			]);
			return { pharmacist, nurse, clinic, item, batchId: batch.batchId };
		});

		try {
			const input = {
				locationId: created.clinic.locationId,
				note: '',
				lines: [{ itemId: created.item.itemId, itemUnitId: created.item.baseItemUnitId, qty: 10 }]
			};
			const requestIds = [
				(await createRequest(created.nurse, input, context)).id,
				(await createRequest(created.nurse, input, context)).id
			];
			const requestItemIds = await Promise.all(
				requestIds.map((id) => requestItemIdOf(id, created.pharmacist))
			);
			await Promise.all(
				requestIds.map((id, index) =>
					reviewRequest(
						created.pharmacist,
						id,
						{
							decision: REVIEW_DECISION.APPROVE,
							reason: '',
							items: [{ requestItemId: requestItemIds[index] ?? 0, qtyApprovedBase: 10 }]
						},
						context
					)
				)
			);

			const results = await Promise.allSettled(
				requestIds.map((id, index) =>
					shipRequest(
						created.pharmacist,
						id,
						{
							reason: '',
							lines: [
								{ requestItemId: requestItemIds[index] ?? 0, batchId: created.batchId, qty: 10 }
							]
						},
						context
					)
				)
			);

			const rejected = results.filter((result) => result.status === 'rejected');
			expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
			expect(rejected).toHaveLength(1);
			expect(rejected[0]?.status === 'rejected' && rejected[0].reason).toBeInstanceOf(
				ValidationError
			);
		} finally {
			await cleanup(created);
		}
	});
});

async function cleanup(created: {
	pharmacist: Actor;
	nurse: Actor;
	clinic: { clinicId: number; locationId: number; code: string };
	item: { itemId: number };
}) {
	const userIds = [created.pharmacist.userId, created.nurse.userId];
	const { itemId } = created.item;
	await testDb.transaction(async (tx) => {
		const requestIds = (
			await tx
				.select({ id: stockRequests.id })
				.from(stockRequests)
				.where(eq(stockRequests.locationId, created.clinic.locationId))
		).map((row) => row.id);
		const unitIds = (
			await tx.select({ id: itemUnits.unitId }).from(itemUnits).where(eq(itemUnits.itemId, itemId))
		).map((row) => row.id);
		await tx.delete(auditLogs).where(inArray(auditLogs.actorUserId, userIds));
		await tx.delete(notifications).where(inArray(notifications.userId, userIds));
		await tx.delete(inventoryLedger).where(eq(inventoryLedger.itemId, itemId));
		await tx.delete(inventoryBalances).where(eq(inventoryBalances.itemId, itemId));
		if (requestIds.length > 0) {
			const requestItemIds = (
				await tx
					.select({ id: stockRequestItems.id })
					.from(stockRequestItems)
					.where(inArray(stockRequestItems.requestId, requestIds))
			).map((row) => row.id);
			if (requestItemIds.length > 0) {
				await tx
					.delete(stockRequestShipments)
					.where(inArray(stockRequestShipments.requestItemId, requestItemIds));
			}
			await tx.delete(stockRequestItems).where(inArray(stockRequestItems.requestId, requestIds));
			await tx.delete(stockRequests).where(inArray(stockRequests.id, requestIds));
		}
		await tx.delete(inventoryBatches).where(eq(inventoryBatches.itemId, itemId));
		await tx.delete(companyItemPrices).where(eq(companyItemPrices.itemId, itemId));
		await tx.delete(itemUnits).where(eq(itemUnits.itemId, itemId));
		await tx.delete(inventoryItems).where(eq(inventoryItems.id, itemId));
		await tx.delete(units).where(inArray(units.id, unitIds));
		await tx.delete(inventoryLocations).where(eq(inventoryLocations.id, created.clinic.locationId));
		await tx.delete(clinics).where(eq(clinics.id, created.clinic.clinicId));
		await tx.delete(documentCounters).where(eq(documentCounters.code, created.clinic.code));
		await tx.delete(user).where(inArray(user.id, userIds));
	});
}

describe('listRequests', () => {
	const ALL_REQUESTS: RequestListQuery = {
		...TEST_LIST,
		status: null,
		search: '',
		companyId: null
	};

	it('disaring per IHC dan bagian nomor permintaan', async () => {
		await withRollback(async (tx) => {
			const pharmacist = await actorWith(tx, ROLE.CAM_PHARMACIST);
			const [satu, dua] = await Promise.all([
				insertTestClinic(tx, 'TEST-RQ-F1'),
				insertTestClinic(tx, 'TEST-RQ-F2')
			]);
			const nurse = await actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-RQ-F1');
			const prefix = `PS-${crypto.randomUUID().slice(0, 8)}`;
			await tx.insert(stockRequests).values(
				[satu, satu, dua].map((clinic, index) => ({
					number: `${prefix}-${index + 1}`,
					locationId: clinic.locationId,
					status: STOCK_REQUEST_STATUS.SUBMITTED,
					requestedBy: nurse.userId
				}))
			);
			const numbersOf = async (query: Partial<typeof ALL_REQUESTS>) => {
				const result = await listRequests(pharmacist, { ...ALL_REQUESTS, ...query });
				expect(result.total).toBe(result.requests.length);
				return result.requests.map((request) => request.number).sort();
			};

			expect(await numbersOf({ search: prefix })).toHaveLength(3);
			expect(await numbersOf({ search: prefix, companyId: 'TEST-RQ-F2' })).toEqual([`${prefix}-3`]);
			expect(await numbersOf({ search: `${prefix}-1` })).toEqual([`${prefix}-1`]);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 permintaan', async () => {
		await withRollback(async (tx) => {
			const [pharmacist, nurse] = await Promise.all([
				actorWith(tx, ROLE.CAM_PHARMACIST),
				actorWith(tx, ROLE.CLINIC_STAFF, 'TEST-LIST')
			]);
			const clinic = await insertTestClinic(tx, 'TEST-LIST');
			const insertRequests = (count: number) =>
				tx.insert(stockRequests).values(
					Array.from({ length: count }, () => ({
						number: testDocumentNumber(),
						locationId: clinic.locationId,
						status: STOCK_REQUEST_STATUS.SUBMITTED,
						requestedBy: nurse.userId
					}))
				);
			const queriesPerActor = async () => [
				await countQueries(() => listRequests(pharmacist, ALL_REQUESTS)),
				await countQueries(() => listRequests(nurse, ALL_REQUESTS))
			];

			await insertRequests(1);
			const single = await queriesPerActor();
			await insertRequests(49);
			const many = await queriesPerActor();

			expect((await listRequests(nurse, ALL_REQUESTS)).total).toBe(50);
			expect(many).toEqual(single);
		});
	});
});
