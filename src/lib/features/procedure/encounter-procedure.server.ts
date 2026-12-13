// Tindakan yang dilakukan dokter atau perawat di kunjungan (D-73). Tidak mengubah stok.
import { lockEncounter, requirePermission } from '#lib/features/encounter/access.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { findProcedurePrice } from './price.server.ts';
import * as repository from './repository.server.ts';
import type { PerformProcedureInput } from './schema.ts';

// Scope kunjungan sudah dicek pemanggil lewat service encounter.
export async function listEncounterProcedures(encounterId: number) {
	return repository.listEncounterProcedures(db, encounterId);
}

export async function performProcedure(
	actor: Actor,
	encounterId: number,
	input: PerformProcedureInput,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		// Kunci kunjungan dipegang dulu, supaya tidak berbarengan dengan penyelesaian kunjungan.
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canCare');

		const procedure = await repository.findProcedureById(tx, input.procedureId);
		if (!procedure?.isActive) throw new ValidationError('Tindakan tidak tersedia.');

		// Harga belum diatur tidak menghalangi tindakan; snapshot-nya NULL, sama seperti obat.
		const unitPrice = await findProcedurePrice(tx, encounter.companyId, procedure.id);
		const encounterProcedureId = await repository.insertEncounterProcedure(tx, {
			encounterId,
			procedureId: procedure.id,
			qty: input.qty,
			unitPrice,
			note: input.note || null,
			performedBy: actor.userId
		});
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PROCEDURE_PERFORMED,
			entityType: AUDIT_ENTITY.ENCOUNTER_PROCEDURE,
			entityId: String(encounterProcedureId),
			companyId: encounter.companyId,
			patientId: String(encounter.patientId),
			after: { encounterId, procedureId: procedure.id, qty: input.qty, unitPrice }
		});
	});
}

// Salah input dibatalkan selama kunjungan belum selesai; barisnya tetap tersimpan.
export async function cancelEncounterProcedure(
	actor: Actor,
	encounterId: number,
	input: { encounterProcedureId: number; reason: string },
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canCare');

		const row = await repository.findEncounterProcedure(
			tx,
			encounterId,
			input.encounterProcedureId
		);
		if (!row) throw new NotFoundError();
		if (row.cancelledAt) throw new ConflictError('Tindakan ini sudah dibatalkan.');

		await repository.cancelEncounterProcedure(tx, row.id, {
			cancelledBy: actor.userId,
			cancelledAt: new Date(),
			cancelReason: input.reason
		});
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PROCEDURE_CANCELLED,
			entityType: AUDIT_ENTITY.ENCOUNTER_PROCEDURE,
			entityId: String(row.id),
			companyId: encounter.companyId,
			patientId: String(encounter.patientId),
			reason: input.reason
		});
	});
}
