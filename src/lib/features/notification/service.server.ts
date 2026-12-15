import { listWindow, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { NotFoundError } from '#lib/server/errors.ts';
import { WAITING_COUNTED_KINDS, type NotificationSummary } from './constants.ts';
import * as repository from './repository.server.ts';
import { listWaitingWork } from './waiting.server.ts';

// Angka lonceng dan menu sidebar.
export async function getNotificationSummary(actor: Actor): Promise<NotificationSummary> {
	const [unread, waiting] = await Promise.all([
		repository.countUnread(db, actor.userId, WAITING_COUNTED_KINDS),
		listWaitingWork(actor)
	]);
	return { unread, waiting };
}

export async function listNotifications(userId: string, paging: Paging) {
	const [notifications, total, unread] = await Promise.all([
		repository.listNotifications(db, userId, listWindow(paging)),
		repository.countNotifications(db, userId),
		repository.countUnread(db, userId)
	]);
	return { notifications, total, unread };
}

// Menandai dibaca dan mengembalikan halaman yang dibuka. Milik orang lain dijawab seperti tidak ada (ERR-17).
export async function openNotification(userId: string, notificationId: number): Promise<string> {
	const href = await repository.findHref(db, userId, notificationId);
	if (!href) throw new NotFoundError();
	await repository.markRead(db, userId, new Date(), notificationId);
	return href;
}

export async function markAllRead(userId: string): Promise<void> {
	await repository.markRead(db, userId, new Date());
}
