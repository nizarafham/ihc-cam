import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { AUDIT_ENTITY } from './constants.ts';

export async function auditEncounter(
	tx: Tx,
	actor: Actor,
	context: RequestContext,
	encounter: { id: number; companyId: string; patientId: number },
	entry: { action: string; before?: unknown; after?: unknown; reason?: string | null }
) {
	await recordAudit(tx, {
		...auditActor(actor, context),
		...entry,
		entityType: AUDIT_ENTITY.ENCOUNTER,
		entityId: String(encounter.id),
		companyId: encounter.companyId,
		patientId: String(encounter.patientId)
	});
}
