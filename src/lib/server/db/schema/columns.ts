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
