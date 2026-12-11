import { todayInJakarta } from '#lib/dates.ts';
import { resolveUnitLines } from '#lib/features/catalog/lookup.server.ts';
import { listItemOptions } from '#lib/features/catalog/service.server.ts';
import { lockEncounter, requirePermission } from '#lib/features/encounter/access.server.ts';
import { LEDGER_TXN_TYPE, REFERENCE_TYPE } from '#lib/features/inventory/constants.ts';
import { allocateFefo, isExpired } from '#lib/features/inventory/fefo.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireClinicLocationId } from '#lib/features/inventory/location.server.ts';
import { listBatchStock } from '#lib/features/inventory/stock.server.ts';
import { findLatestPrices } from '#lib/features/purchasing/price.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';
import type { DispenseInput } from './schema.ts';

// Scope kunjungan sudah dicek pemanggil lewat service encounter.
export async function listDispensings(encounterId: number) {
	return repository.listDispensings(db, encounterId);
}

// Item yang stok kliniknya masih bisa diberikan, beserta sisa dalam satuan dasar.
export async function listDispensableItems(clinicId: number) {
	const [items, locationId] = await Promise.all([
		listItemOptions(),
		requireClinicLocationId(db, clinicId)
	]);
	const stock = await listBatchStock(
		db,
		locationId,
		items.map((item) => item.id)
	);
	const today = todayInJakarta();
	const availableByItem = new Map<number, number>();
	for (const batch of stock) {
		if (isExpired(batch.expiresOn, today)) continue;
		availableByItem.set(batch.itemId, (availableByItem.get(batch.itemId) ?? 0) + batch.qty);
	}
	return items
		.map((item) => ({ ...item, available: availableByItem.get(item.id) ?? 0 }))
		.filter((item) => item.available > 0);
}

// Obat atau BHP diberikan ke pasien: stok klinik langsung berkurang, batch dipilih FEFO (D-68).
export async function dispense(
	actor: Actor,
	encounterId: number,
	input: DispenseInput,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		// Kunci kunjungan dipegang dulu, supaya tidak berbarengan dengan penyelesaian kunjungan.
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canCare');

		const locationId = await requireClinicLocationId(tx, encounter.clinicId);
		const [line] = await resolveUnitLines(tx, [input]);
		if (!line) throw new Error('Baris obat tidak terbentuk');
		const stock = await listBatchStock(tx, locationId, [line.item.id]);
		const { allocations, shortfall } = allocateFefo(stock, line.qtyBase, todayInJakarta());
		if (shortfall > 0) {
			throw new ValidationError(
				`Stok ${line.item.name} di klinik tidak cukup. Tersisa ${line.qtyBase - shortfall} ${line.item.baseUnitName}.`
			);
		}

		const dispensingId = await repository.insertDispensing(tx, {
			encounterId,
			itemId: line.item.id,
			itemUnitId: line.itemUnit.id,
			unitFactor: line.itemUnit.factor,
			qty: line.qty,
			instructions: input.instructions || null,
			givenBy: actor.userId
		});
		const prices = await findLatestPrices(
			tx,
			allocations.map((allocation) => allocation.batchId)
		);
		await repository.insertBatches(
			tx,
			allocations.map(({ batchId, qty }) => ({
				dispensingId,
				batchId,
				qtyBase: qty,
				purchaseUnitPrice: prices.get(batchId)?.unitPrice ?? null,
				purchaseUnitFactor: prices.get(batchId)?.unitFactor ?? null
			}))
		);
		await postLedger(
			tx,
			allocations.map(({ batchId, qty }) => ({
				locationId,
				itemId: line.item.id,
				batchId,
				qtyDelta: -qty,
				txnType: LEDGER_TXN_TYPE.DISPENSE_OUT,
				referenceType: REFERENCE_TYPE.DISPENSING,
				referenceId: dispensingId,
				reason: null,
				actorUserId: actor.userId
			}))
		);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.DISPENSED,
			entityType: AUDIT_ENTITY.DISPENSING,
			entityId: String(dispensingId),
			companyId: encounter.companyId,
			patientId: String(encounter.patientId),
			after: { encounterId, itemId: line.item.id, qtyBase: line.qtyBase, allocations }
		});
	});
}

// Salah input dibatalkan selama kunjungan belum selesai. Stok kembali ke batch asalnya (AC-INV-05).
export async function cancelDispensing(
	actor: Actor,
	encounterId: number,
	input: { dispensingId: number; reason: string },
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canCare');

		const dispensing = await repository.findDispensing(tx, encounterId, input.dispensingId);
		if (!dispensing) throw new NotFoundError();
		if (dispensing.cancelledAt) throw new ConflictError('Pemberian obat ini sudah dibatalkan.');

		const [locationId, batches] = await Promise.all([
			requireClinicLocationId(tx, encounter.clinicId),
			repository.listBatches(tx, dispensing.id)
		]);
		await repository.cancelDispensing(tx, dispensing.id, {
			cancelledBy: actor.userId,
			cancelledAt: new Date(),
			cancelReason: input.reason
		});
		await postLedger(
			tx,
			batches.map((batch) => ({
				locationId,
				itemId: dispensing.itemId,
				batchId: batch.batchId,
				qtyDelta: batch.qtyBase,
				txnType: LEDGER_TXN_TYPE.DISPENSE_CANCEL_IN,
				referenceType: REFERENCE_TYPE.DISPENSING,
				referenceId: dispensing.id,
				// Alasan bisa memuat info pasien, sedangkan riwayat stok dibaca Farmasi CAM.
				reason: null,
				actorUserId: actor.userId
			}))
		);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.DISPENSING_CANCELLED,
			entityType: AUDIT_ENTITY.DISPENSING,
			entityId: String(dispensing.id),
			companyId: encounter.companyId,
			patientId: String(encounter.patientId),
			reason: input.reason
		});
	});
}
