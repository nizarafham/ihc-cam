import {
	bigint,
	boolean,
	datetime,
	index,
	mysqlTable,
	uniqueIndex,
	varchar
} from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';

// Daftar perusahaan yang dilayani IHC, bukan master perusahaan (master ada di medicalcitra, D-01).
// company_id unik karena satu perusahaan punya satu klinik (D-44).
export const clinics = mysqlTable(
	'clinics',
	{
		id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
		companyId: varchar({ length: 64 }).notNull().unique(),
		companyName: varchar({ length: 255 }).notNull(),
		name: varchar({ length: 255 }).notNull(),
		isActive: boolean().notNull().default(true),
		// NULL untuk klinik dari seed (D-77).
		createdBy: varchar({ length: 36 }).references(() => user.id),
		createdAt: datetime({ fsp: 3 })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedBy: varchar({ length: 36 }).references(() => user.id),
		updatedAt: datetime({ fsp: 3 })
	},
	(table) => [
		index('clinics_created_by_idx').on(table.createdBy),
		index('clinics_updated_by_idx').on(table.updatedBy)
	]
);

export const userRoles = mysqlTable(
	'user_roles',
	{
		id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
		userId: varchar({ length: 36 })
			.notNull()
			.references(() => user.id),
		role: varchar({ length: 32 }).notNull(),
		isActive: boolean().notNull().default(true),
		createdBy: varchar({ length: 36 }).references(() => user.id),
		createdAt: datetime({ fsp: 3 })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedBy: varchar({ length: 36 }).references(() => user.id),
		updatedAt: datetime({ fsp: 3 })
	},
	(table) => [
		uniqueIndex('user_roles_user_role_uq').on(table.userId, table.role),
		index('user_roles_role_idx').on(table.role),
		index('user_roles_created_by_idx').on(table.createdBy),
		index('user_roles_updated_by_idx').on(table.updatedBy)
	]
);

// Scope melekat ke pasangan user+role, bukan ke user (D-40).
export const userRoleScopes = mysqlTable(
	'user_role_scopes',
	{
		id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
		userRoleId: bigint({ mode: 'number', unsigned: true })
			.notNull()
			.references(() => userRoles.id),
		companyId: varchar({ length: 64 }).notNull()
	},
	(table) => [
		uniqueIndex('user_role_scopes_role_company_uq').on(table.userRoleId, table.companyId),
		index('user_role_scopes_company_idx').on(table.companyId)
	]
);

// Percobaan login yang belum berhasil, untuk membatasi tebak password (D-85). Email disimpan apa
// adanya, termasuk yang tidak terdaftar. Baris dihapus setelah berhasil atau lewat masa hitungnya.
export const loginAttempts = mysqlTable(
	'login_attempts',
	{
		id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
		email: varchar({ length: 255 }).notNull(),
		createdAt: datetime({ fsp: 3 })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [
		index('login_attempts_email_idx').on(table.email, table.createdAt),
		index('login_attempts_created_at_idx').on(table.createdAt)
	]
);
