import type { DbOrTx } from './db';
import { auditLogs } from './db/schema';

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
	await db.insert(auditLogs).values({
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
	});
}
