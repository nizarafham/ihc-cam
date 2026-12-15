import { and, count, desc, eq, isNull, notInArray } from 'drizzle-orm';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { notifications } from '#lib/server/db/schema/index.ts';
import type { NotificationKind } from './constants.ts';

export async function insertNotifications(
	db: DbOrTx,
	rows: (typeof notifications.$inferInsert)[]
): Promise<void> {
	await db.insert(notifications).values(rows);
}

// Terbaru di depan; id naik sesuai urutan dibuat.
export async function listNotifications(
	db: DbOrTx,
	userId: string,
	{ limit, offset }: { limit: number; offset: number }
) {
	return db
		.select({
			id: notifications.id,
			title: notifications.title,
			body: notifications.body,
			createdAt: notifications.createdAt,
			readAt: notifications.readAt
		})
		.from(notifications)
		.where(eq(notifications.userId, userId))
		.orderBy(desc(notifications.id))
		.limit(limit)
		.offset(offset);
}

export async function countNotifications(db: DbOrTx, userId: string): Promise<number> {
	const [row] = await db
		.select({ total: count() })
		.from(notifications)
		.where(eq(notifications.userId, userId));
	return row?.total ?? 0;
}

export async function countUnread(
	db: DbOrTx,
	userId: string,
	exceptKinds: readonly NotificationKind[] = []
): Promise<number> {
	const [row] = await db
		.select({ total: count() })
		.from(notifications)
		.where(
			and(
				eq(notifications.userId, userId),
				isNull(notifications.readAt),
				exceptKinds.length > 0 ? notInArray(notifications.kind, [...exceptKinds]) : undefined
			)
		);
	return row?.total ?? 0;
}

export async function findHref(db: DbOrTx, userId: string, notificationId: number) {
	const [row] = await db
		.select({ href: notifications.href })
		.from(notifications)
		.where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
	return row?.href;
}

// Tanpa notificationId berarti semua milik user itu. Waktu baca pertama tidak ditimpa.
export async function markRead(
	db: DbOrTx,
	userId: string,
	readAt: Date,
	notificationId?: number
): Promise<void> {
	await db
		.update(notifications)
		.set({ readAt })
		.where(
			and(
				eq(notifications.userId, userId),
				isNull(notifications.readAt),
				notificationId === undefined ? undefined : eq(notifications.id, notificationId)
			)
		);
}
