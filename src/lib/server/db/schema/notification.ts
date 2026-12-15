import { datetime, index, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, primaryId, userId } from './columns.ts';

// Satu baris per penerima (D-83). Dibuat di transaksi aksi yang memicunya, jadi ikut batal jika aksinya gagal.
// created_by adalah pelaku aksi itu. read_at NULL berarti belum dibaca.
export const notifications = mysqlTable(
	'notifications',
	{
		id: primaryId(),
		userId: userId()
			.notNull()
			.references(() => user.id),
		kind: varchar({ length: 32 }).notNull(),
		title: varchar({ length: 120 }).notNull(),
		// Muat nama IHC (255) dan nomor dokumen (96), supaya aksinya tidak gagal karena teks kepanjangan.
		body: varchar({ length: 500 }).notNull(),
		// Path halaman terkait di aplikasi ini.
		href: varchar({ length: 512 }).notNull(),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt(),
		readAt: datetime({ fsp: 3 })
	},
	(table) => [
		index('notifications_user_idx').on(table.userId),
		index('notifications_user_read_idx').on(table.userId, table.readAt),
		index('notifications_created_by_idx').on(table.createdBy)
	]
);
