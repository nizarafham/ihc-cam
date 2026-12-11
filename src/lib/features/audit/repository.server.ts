import { and, asc, count, desc, eq, gte } from 'drizzle-orm';
import type { DateRange, ListWindow } from '#lib/list-query.ts';
import type { DbOrTx } from '#lib/server/db/index.ts';
import { timeInRange } from '#lib/server/db/date-range.ts';
import { auditLogs, user } from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';

// Append-only, jadi urutan id sama dengan urutan waktu.
const AUDIT_ORDER: SortOptions = {
	no: [[auditLogs.id, desc]],
	tanggal: [[auditLogs.id, asc]]
};

export async function listAuditLogs(db: DbOrTx, filter: { range: DateRange } & ListWindow) {
	return db
		.select({
			id: auditLogs.id,
			createdAt: auditLogs.createdAt,
			actorName: user.name,
			actorRole: auditLogs.actorRole,
			action: auditLogs.action,
			entityType: auditLogs.entityType,
			entityId: auditLogs.entityId,
			companyId: auditLogs.companyId,
			requestId: auditLogs.requestId
		})
		.from(auditLogs)
		.leftJoin(user, eq(user.id, auditLogs.actorUserId))
		.where(timeInRange(auditLogs.createdAt, filter.range))
		.orderBy(...sortOrder(AUDIT_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countAuditLogs(db: DbOrTx, range: DateRange) {
	const [row] = await db
		.select({ total: count() })
		.from(auditLogs)
		.where(timeInRange(auditLogs.createdAt, range));
	return row?.total ?? 0;
}

export async function hasEntrySince(
	db: DbOrTx,
	filter: {
		actorUserId: string;
		action: string;
		entityType: string;
		entityId: string;
		since: Date;
	}
): Promise<boolean> {
	const [row] = await db
		.select({ id: auditLogs.id })
		.from(auditLogs)
		.where(
			and(
				eq(auditLogs.entityType, filter.entityType),
				eq(auditLogs.entityId, filter.entityId),
				eq(auditLogs.actorUserId, filter.actorUserId),
				eq(auditLogs.action, filter.action),
				gte(auditLogs.createdAt, filter.since)
			)
		)
		.limit(1);
	return row !== undefined;
}
