import { and, asc, count, eq, inArray, like, or, type SQL } from 'drizzle-orm';
import type { DbOrTx } from '#lib/server/db';
import {
	account,
	clinics,
	session,
	user,
	userRoles,
	userRoleScopes
} from '#lib/server/db/schema';

export type UserListFilter = {
	// null berarti tanpa batas perusahaan (role global).
	companyIds: string[] | null;
	search: string;
	limit: number;
	offset: number;
};

export async function selectGrantRows(db: DbOrTx, userId: string) {
	return db
		.select({ role: userRoles.role, companyId: userRoleScopes.companyId })
		.from(userRoles)
		.leftJoin(userRoleScopes, eq(userRoleScopes.userRoleId, userRoles.id))
		.where(and(eq(userRoles.userId, userId), eq(userRoles.isActive, true)));
}

function userListWhere(db: DbOrTx, filter: Omit<UserListFilter, 'limit' | 'offset'>) {
	const conditions: SQL[] = [];
	if (filter.companyIds) {
		const scopedUserIds = db
			.select({ userId: userRoles.userId })
			.from(userRoles)
			.innerJoin(userRoleScopes, eq(userRoleScopes.userRoleId, userRoles.id))
			.where(inArray(userRoleScopes.companyId, filter.companyIds));
		conditions.push(inArray(user.id, scopedUserIds));
	}
	if (filter.search) {
		const pattern = `%${escapeLike(filter.search)}%`;
		const searchCondition = or(like(user.name, pattern), like(user.email, pattern));
		if (searchCondition) conditions.push(searchCondition);
	}
	return and(...conditions);
}

export async function listUsers(db: DbOrTx, filter: UserListFilter) {
	return db
		.select({ id: user.id, name: user.name, email: user.email, isActive: user.isActive })
		.from(user)
		.where(userListWhere(db, filter))
		.orderBy(asc(user.name), asc(user.id))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countUsers(db: DbOrTx, filter: Omit<UserListFilter, 'limit' | 'offset'>) {
	const [row] = await db.select({ total: count() }).from(user).where(userListWhere(db, filter));
	return row?.total ?? 0;
}

export async function listAccessForUsers(db: DbOrTx, userIds: string[]) {
	return db
		.select({
			userId: userRoles.userId,
			role: userRoles.role,
			companyId: userRoleScopes.companyId,
			companyName: clinics.companyName
		})
		.from(userRoles)
		.leftJoin(userRoleScopes, eq(userRoleScopes.userRoleId, userRoles.id))
		.leftJoin(clinics, eq(clinics.companyId, userRoleScopes.companyId))
		.where(and(inArray(userRoles.userId, userIds), eq(userRoles.isActive, true)))
		.orderBy(asc(userRoles.role), asc(userRoleScopes.companyId));
}

export async function findUserById(db: DbOrTx, userId: string) {
	const [row] = await db
		.select({
			id: user.id,
			name: user.name,
			email: user.email,
			isActive: user.isActive,
			createdAt: user.createdAt
		})
		.from(user)
		.where(eq(user.id, userId));
	return row;
}

export async function findUserIdByEmail(db: DbOrTx, email: string) {
	const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
	return row?.id;
}

export async function insertUser(
	db: DbOrTx,
	values: { id: string; name: string; email: string; now: Date }
) {
	await db.insert(user).values({
		id: values.id,
		name: values.name,
		email: values.email,
		emailVerified: false,
		isActive: true,
		createdAt: values.now,
		updatedAt: values.now
	});
}

export async function insertCredentialAccount(
	db: DbOrTx,
	values: { id: string; userId: string; passwordHash: string; now: Date }
) {
	// Bentuk baris mengikuti sign-up email Better Auth: providerId "credential", accountId = userId.
	await db.insert(account).values({
		id: values.id,
		accountId: values.userId,
		providerId: 'credential',
		userId: values.userId,
		password: values.passwordHash,
		createdAt: values.now,
		updatedAt: values.now
	});
}

export async function setUserActive(db: DbOrTx, userId: string, isActive: boolean) {
	await db.update(user).set({ isActive, updatedAt: new Date() }).where(eq(user.id, userId));
}

export async function deleteSessionsOfUser(db: DbOrTx, userId: string) {
	await db.delete(session).where(eq(session.userId, userId));
}

export async function findUserRole(db: DbOrTx, userId: string, role: string) {
	const [row] = await db
		.select({ id: userRoles.id, isActive: userRoles.isActive })
		.from(userRoles)
		.where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)))
		.for('update');
	return row;
}

export async function insertUserRole(
	db: DbOrTx,
	values: { userId: string; role: string; createdBy: string }
) {
	const [row] = await db.insert(userRoles).values(values).$returningId();
	if (!row) throw new Error('Insert user_roles tidak mengembalikan id');
	return row.id;
}

export async function setUserRoleActive(db: DbOrTx, userRoleId: number, isActive: boolean) {
	await db.update(userRoles).set({ isActive }).where(eq(userRoles.id, userRoleId));
}

export async function insertScope(db: DbOrTx, userRoleId: number, companyId: string) {
	await db.insert(userRoleScopes).values({ userRoleId, companyId });
}

export async function deleteScope(db: DbOrTx, userRoleId: number, companyId: string) {
	const [result] = await db
		.delete(userRoleScopes)
		.where(and(eq(userRoleScopes.userRoleId, userRoleId), eq(userRoleScopes.companyId, companyId)));
	return result.affectedRows;
}

export async function countScopes(db: DbOrTx, userRoleId: number) {
	const [row] = await db
		.select({ total: count() })
		.from(userRoleScopes)
		.where(eq(userRoleScopes.userRoleId, userRoleId));
	return row?.total ?? 0;
}

export async function listClinics(db: DbOrTx, filter: { companyIds: string[] | null; activeOnly: boolean }) {
	const conditions: SQL[] = [];
	if (filter.companyIds) conditions.push(inArray(clinics.companyId, filter.companyIds));
	if (filter.activeOnly) conditions.push(eq(clinics.isActive, true));
	return db
		.select({
			id: clinics.id,
			companyId: clinics.companyId,
			companyName: clinics.companyName,
			name: clinics.name,
			isActive: clinics.isActive
		})
		.from(clinics)
		.where(and(...conditions))
		.orderBy(asc(clinics.companyName));
}

export async function findClinicByCompanyId(db: DbOrTx, companyId: string) {
	const [row] = await db
		.select({ id: clinics.id, isActive: clinics.isActive })
		.from(clinics)
		.where(eq(clinics.companyId, companyId));
	return row;
}

export async function findClinicById(db: DbOrTx, clinicId: number) {
	const [row] = await db
		.select({
			id: clinics.id,
			companyId: clinics.companyId,
			name: clinics.name,
			isActive: clinics.isActive
		})
		.from(clinics)
		.where(eq(clinics.id, clinicId));
	return row;
}

export async function insertClinic(
	db: DbOrTx,
	values: { companyId: string; companyName: string; name: string }
) {
	const [row] = await db.insert(clinics).values(values).$returningId();
	if (!row) throw new Error('Insert clinics tidak mengembalikan id');
	return row.id;
}

export async function setClinicActive(db: DbOrTx, clinicId: number, isActive: boolean) {
	await db.update(clinics).set({ isActive }).where(eq(clinics.id, clinicId));
}

function escapeLike(value: string) {
	return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
