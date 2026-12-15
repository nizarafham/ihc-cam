import { listMcuSummaries } from '#lib/features/patient/mcu-summary.server.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ValidationError } from '#lib/server/errors.ts';
import { lockEncounter, requireEncounter, requirePermission } from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import { AUDIT_ACTION } from './constants.ts';
import { currentFitness } from './fitness.ts';
import * as repository from './repository.server.ts';
import type { FitnessInput } from './schema.ts';

// Riwayat keputusan dokter IHC, terbaru di depan. Scope kunjungan sudah dicek pemanggil.
export async function listFitnessChanges(patientId: number) {
	return repository.listFitnessChanges(db, patientId);
}

// Status sebelum ditentukan server, bukan dikirim dari form (FR-IHC-042, AC-25).
export async function changeFitness(
	actor: Actor,
	encounterId: number,
	input: FitnessInput,
	context: RequestContext
): Promise<void> {
	const subject = await requireEncounter(db, actor, encounterId);
	requirePermission(subject, 'canExamine');
	// Panggilan HTTP di luar transaksi, supaya kunci tidak ditahan selama menunggu medicalcitra.
	const { summaries } = await listMcuSummaries(actor, subject);

	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canExamine');
		const changes = await repository.listFitnessChanges(tx, encounter.patientId);
		const current = currentFitness(summaries, changes);
		if (!current) {
			throw new ValidationError(
				'Status awal belum diketahui karena ringkasan MCU belum tersedia. Coba lagi nanti.'
			);
		}
		if (current.status === input.statusAfter) {
			throw new ValidationError('Status baru sama dengan status sekarang.');
		}
		await repository.insertFitnessChange(tx, {
			patientId: encounter.patientId,
			encounterId,
			mcuEncounterId: current.mcuEncounterId,
			statusBefore: current.status,
			statusAfter: input.statusAfter,
			reason: input.reason,
			decidedBy: actor.userId
		});
		await auditEncounter(tx, actor, context, encounter, {
			action: AUDIT_ACTION.FITNESS_STATUS_CHANGED,
			before: { status: current.status },
			after: { status: input.statusAfter },
			reason: input.reason
		});
	});
}
