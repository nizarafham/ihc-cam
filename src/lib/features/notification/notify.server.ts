// Dipanggil service fitur lain di dalam transaksi aksinya (D-83).
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import type { NotificationMessage } from './messages.ts';
import * as repository from './repository.server.ts';

// Pelaku tidak diberi tahu tentang aksinya sendiri.
export async function notify(
	tx: Tx,
	actor: Actor,
	recipientIds: readonly (string | null)[],
	message: NotificationMessage
): Promise<void> {
	const userIds = [...new Set(recipientIds)].filter(
		(id): id is string => id !== null && id !== actor.userId
	);
	if (userIds.length === 0) return;
	const createdAt = new Date();
	await repository.insertNotifications(
		tx,
		userIds.map((userId) => ({ ...message, userId, createdBy: actor.userId, createdAt }))
	);
}
