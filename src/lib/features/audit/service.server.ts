import { listWindow, type ListQuery } from '#lib/list-query.ts';
import { companyFilterOf } from '#lib/features/account/grants.ts';
import type { Report, ReportFormat, ReportName } from '#lib/report.ts';
import {
	auditActor,
	recordAudit,
	type AuditEntry,
	type RequestContext
} from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { OutOfScopeError, type AppError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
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

// Percobaan membuka atau mengubah data perusahaan lain (BR-022, D-88). Dipanggil setelah transaksi
// yang menolaknya selesai, supaya catatannya tidak ikut dibatalkan.
export async function recordDeniedAccess(cause: AppError): Promise<void> {
	if (!(cause instanceof OutOfScopeError)) return;
	const { actor, entity } = cause;
	await recordViewOnce({
		actorUserId: actor.userId,
		actorRole: actor.grants[0]?.role ?? null,
		action: AUDIT_ACTION.ACCESS_DENIED,
		entityType: entity.entityType,
		entityId: String(entity.entityId),
		companyId: entity.companyId
	});
}

// Setiap laporan Excel dan PDF dari semua role (BR-022, FR-PIC-013, D-88). Tidak dibatasi sekali per
// 30 menit seperti catatan lihat: unduhan ulang tetap tercatat.
export async function recordReportDownload(
	actor: Actor,
	context: RequestContext,
	download: { name: ReportName; format: ReportFormat; ownerId: string | null; report: Report }
): Promise<void> {
	const { name, format, ownerId, report } = download;
	const scope = companyFilterOf(actor.grants);
	// null berarti semua perusahaan.
	const companyIds = scope.all ? null : scope.companyIds;
	await recordAudit(db, {
		...auditActor(actor, context),
		action: AUDIT_ACTION.REPORT_DOWNLOADED,
		entityType: AUDIT_ENTITY.REPORT,
		entityId: name,
		companyId: companyIds?.length === 1 ? companyIds[0] : null,
		after: {
			format,
			ownerId,
			companyIds,
			filters: report.filters,
			page: report.pageText,
			rows: report.rows.length
		}
	});
}
