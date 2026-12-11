import { listWindow, type ListQuery } from '#lib/list-query.ts';
import { recordAudit, type AuditEntry } from '#lib/server/audit.ts';
import { db } from '#lib/server/db/index.ts';
import * as repository from './repository.server.ts';

const VIEW_WINDOW_MS = 30 * 60 * 1000;

export async function listAuditLogs({ range, paging }: ListQuery) {
	const [entries, total] = await Promise.all([
		repository.listAuditLogs(db, { range, ...listWindow(paging) }),
		repository.countAuditLogs(db, range)
	]);
	return { entries, total };
}

// Akses rekam medis dicatat paling sering sekali per 30 menit per orang per data,
// supaya muat ulang halaman tidak memenuhi audit log.
export async function recordViewOnce(
	entry: AuditEntry & { actorUserId: string; entityId: string }
): Promise<void> {
	const { actorUserId, action, entityType, entityId } = entry;
	const since = new Date(Date.now() - VIEW_WINDOW_MS);
	const isRecorded = await repository.hasEntrySince(db, {
		actorUserId,
		action,
		entityType,
		entityId,
		since
	});
	if (!isRecorded) await recordAudit(db, entry);
}
