import type { Actor } from './authz.ts';
import type { DbOrTx } from './db/create-db.ts';
import { auditLogs } from './db/schema/index.ts';

export type RequestContext = { requestId: string };

export type AuditEntry = {
	actorUserId: string | null;
	actorRole: string | null;
	action: string;
	entityType: string;
	entityId?: string | null;
	companyId?: string | null;
	patientId?: string | null;
	before?: unknown;
	after?: unknown;
	reason?: string | null;
	requestId?: string | null;
};

// Dipanggil di transaksi yang sama dengan perubahan yang dicatat, supaya keduanya jadi atau gagal bersama.
export async function recordAudit(db: DbOrTx, entry: AuditEntry): Promise<void> {
	await recordAudits(db, [entry]);
}

export async function recordAudits(db: DbOrTx, entries: AuditEntry[]): Promise<void> {
	if (entries.length === 0) return;
	await db.insert(auditLogs).values(
		entries.map((entry) => ({
			actorUserId: entry.actorUserId,
			actorRole: entry.actorRole,
			action: entry.action,
			entityType: entry.entityType,
			entityId: entry.entityId ?? null,
			companyId: entry.companyId ?? null,
			patientId: entry.patientId ?? null,
			before: entry.before ?? null,
			after: entry.after ?? null,
			reason: entry.reason ?? null,
			requestId: entry.requestId ?? null
		}))
	);
}

// Role yang dicatat adalah role pertama dari grant yang dipakai aksi (sudah disaring requireRole).
export function auditActor(actor: Actor, context: RequestContext) {
	return {
		actorUserId: actor.userId,
		actorRole: actor.grants[0]?.role ?? null,
		requestId: context.requestId
	};
}
