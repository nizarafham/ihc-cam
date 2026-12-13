import { bigint, datetime, varchar } from 'drizzle-orm/mysql-core';

export const primaryId = () =>
	bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey();

export const foreignId = () => bigint({ mode: 'number', unsigned: true });

// Id user Better Auth berupa UUID string.
export const userId = () => varchar({ length: 36 });

export const createdAt = () =>
	datetime({ fsp: 3 })
		.notNull()
		.$defaultFn(() => new Date());

// NULL berarti baris belum pernah diubah (D-77).
export const updatedAt = () => datetime({ fsp: 3 });

// Nomor dokumen yang dilihat orang, misalnya KJ-CMP001-20261213-0007 (D-79).
export const documentNumber = () => varchar({ length: 40 }).notNull().unique();
