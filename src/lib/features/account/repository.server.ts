import { and, asc, count, eq, inArray, like, lt, ne, or, type SQL } from 'drizzle-orm';
import type { ListWindow } from '#lib/list-query.ts';
import type { DbOrTx } from '#lib/server/db/index.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	account,
	clinics,
	loginAttempts,
	session,
	user,
	userRoles,
	userRoleScopes
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';

export type UserListFilter = {
	// null berarti tanpa batas perusahaan (role global).
	companyIds: string[] | null;
	search: string;
};

const USER_ORDER: SortOptions = {
	no: [
		[user.name, asc],
		[user.id, asc]
	]
};

export async function selectGrantRows(db: DbOrTx, userId: string) {
	return db
		.select({ role: userRoles.role, companyId: userRoleScopes.companyId })
		.from(userRoles)
		.leftJoin(userRoleScopes, eq(userRoleScopes.userRoleId, userRoles.id))
		.where(and(eq(userRoles.userId, userId), eq(userRoles.isActive, true)));
}

// companyId null untuk role global, yang tidak punya baris scope.
export async function listActiveUserIds(
	db: DbOrTx,
	{ role, companyId }: { role: string; companyId: string | null }
) {
	const query = db
		.select({ id: user.id })
		.from(user)
		.innerJoin(userRoles, eq(userRoles.userId, user.id));
	const isActiveWithRole = and(
		eq(userRoles.role, role),
		eq(userRoles.isActive, true),
		eq(user.isActive, true)
	);
	if (companyId === null) return query.where(isActiveWithRole);
	return query
		.innerJoin(userRoleScopes, eq(userRoleScopes.userRoleId, userRoles.id))
		.where(and(isActiveWithRole, eq(userRoleScopes.companyId, companyId)));
}

function userListWhere(db: DbOrTx, filter: UserListFilter) {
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
		const pattern = containsPattern(filter.search);
		const searchCondition = or(like(user.name, pattern), like(user.email, pattern));
		if (searchCondition) conditions.push(searchCondition);
	}
	return and(...conditions);
}

export async function listUsers(db: DbOrTx, filter: UserListFilter & ListWindow) {
	return db
		.select({ id: user.id, name: user.name, email: user.email, isActive: user.isActive })
		.from(user)
		.where(userListWhere(db, filter))
		.orderBy(...sortOrder(USER_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countUsers(db: DbOrTx, filter: UserListFilter) {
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

export async function listExistingEmails(db: DbOrTx, emails: string[]) {
	if (emails.length === 0) return [];
	const rows = await db.select({ email: user.email }).from(user).where(inArray(user.email, emails));
	return rows.map((row) => row.email);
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

const CREDENTIAL_PROVIDER = 'credential';

export async function insertCredentialAccount(
	db: DbOrTx,
	values: { id: string; userId: string; passwordHash: string; now: Date }
) {
	// Bentuk baris mengikuti sign-up email Better Auth: providerId "credential", accountId = userId.
	await db.insert(account).values({
		id: values.id,
		accountId: values.userId,
		providerId: CREDENTIAL_PROVIDER,
		userId: values.userId,
		password: values.passwordHash,
		createdAt: values.now,
		updatedAt: values.now
	});
}

export async function setUserActive(db: DbOrTx, userId: string, isActive: boolean) {
	await db.update(user).set({ isActive, updatedAt: new Date() }).where(eq(user.id, userId));
}

// exceptSessionId: sesi yang sedang dipakai user tidak ikut dihapus.
export async function deleteSessionsOfUser(db: DbOrTx, userId: string, exceptSessionId?: string) {
	await db
		.delete(session)
		.where(
			and(eq(session.userId, userId), exceptSessionId ? ne(session.id, exceptSessionId) : undefined)
		);
}

const credentialOf = (userId: string) =>
	and(eq(account.userId, userId), eq(account.providerId, CREDENTIAL_PROVIDER));

export async function findPasswordHash(db: DbOrTx, userId: string) {
	const [row] = await db
		.select({ password: account.password })
		.from(account)
		.where(credentialOf(userId));
	return row?.password ?? null;
}

export async function updatePasswordHash(db: DbOrTx, userId: string, passwordHash: string) {
	await db
		.update(account)
		.set({ password: passwordHash, updatedAt: new Date() })
		.where(credentialOf(userId));
}

// ---- Percobaan login (D-85)

export async function insertLoginAttempt(db: DbOrTx, email: string, createdAt: Date) {
	const [row] = await db.insert(loginAttempts).values({ email, createdAt }).$returningId();
	if (!row) throw new Error('Insert login_attempts tidak mengembalikan id');
	return row.id;
}

export async function countLoginAttempts(db: DbOrTx, email: string) {
	const [row] = await db
		.select({ total: count() })
		.from(loginAttempts)
		.where(eq(loginAttempts.email, email));
	return row?.total ?? 0;
}

export async function deleteLoginAttempt(db: DbOrTx, attemptId: number) {
	await db.delete(loginAttempts).where(eq(loginAttempts.id, attemptId));
}

export async function deleteLoginAttemptsOf(db: DbOrTx, email: string) {
	await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}

export async function deleteLoginAttemptsBefore(db: DbOrTx, before: Date) {
	await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, before));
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

export async function setUserRoleActive(
	db: DbOrTx,
	userRoleId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(userRoles)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(userRoles.id, userRoleId));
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

const clinicColumns = {
	id: clinics.id,
	companyId: clinics.companyId,
	companyName: clinics.companyName,
	name: clinics.name,
	isActive: clinics.isActive
};

const CLINIC_ORDER: SortOptions = {
	no: [
		[clinics.companyName, asc],
		[clinics.id, asc]
	]
};

export async function listClinicPage(db: DbOrTx, { sort, limit, offset }: ListWindow) {
	return db
		.select(clinicColumns)
		.from(clinics)
		.orderBy(...sortOrder(CLINIC_ORDER, sort))
		.limit(limit)
		.offset(offset);
}

export async function countClinics(db: DbOrTx) {
	const [row] = await db.select({ total: count() }).from(clinics);
	return row?.total ?? 0;
}

export async function listClinics(
	db: DbOrTx,
	filter: { companyIds: string[] | null; activeOnly: boolean }
) {
	const conditions: SQL[] = [];
	if (filter.companyIds) conditions.push(inArray(clinics.companyId, filter.companyIds));
	if (filter.activeOnly) conditions.push(eq(clinics.isActive, true));
	return db
		.select(clinicColumns)
		.from(clinics)
		.where(and(...conditions))
		.orderBy(asc(clinics.companyName));
}

export type ClinicOptionFilter = { companyIds: string[] | null; search: string };

// Klinik aktif dalam scope; dicari lewat nama perusahaan atau nama klinik.
function clinicOptionWhere(filter: ClinicOptionFilter) {
	const conditions: SQL[] = [eq(clinics.isActive, true)];
	if (filter.companyIds) conditions.push(inArray(clinics.companyId, filter.companyIds));
	if (filter.search) {
		const pattern = containsPattern(filter.search);
		const search = or(like(clinics.companyName, pattern), like(clinics.name, pattern));
		if (search) conditions.push(search);
	}
	return and(...conditions);
}

export async function listClinicOptionPage(db: DbOrTx, filter: ClinicOptionFilter & ListWindow) {
	if (filter.companyIds?.length === 0) return [];
	return db
		.select(clinicColumns)
		.from(clinics)
		.where(clinicOptionWhere(filter))
		.orderBy(...sortOrder(CLINIC_ORDER, filter.sort))
		.limit(filter.limit)
		.offset(filter.offset);
}

export async function countClinicOptions(db: DbOrTx, filter: ClinicOptionFilter) {
	if (filter.companyIds?.length === 0) return 0;
	const [row] = await db.select({ total: count() }).from(clinics).where(clinicOptionWhere(filter));
	return row?.total ?? 0;
}

export async function findClinicByCompanyId(db: DbOrTx, companyId: string) {
	const [row] = await db
		.select({ id: clinics.id, isActive: clinics.isActive })
		.from(clinics)
		.where(eq(clinics.companyId, companyId));
	return row;
}

export async function listExistingClinicCompanyIds(db: DbOrTx, companyIds: string[]) {
	if (companyIds.length === 0) return [];
	const rows = await db
		.select({ companyId: clinics.companyId })
		.from(clinics)
		.where(inArray(clinics.companyId, companyIds));
	return rows.map((row) => row.companyId);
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
	values: { companyId: string; companyName: string; name: string },
	createdBy: string | null
) {
	const [row] = await db
		.insert(clinics)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert clinics tidak mengembalikan id');
	return row.id;
}

export async function setClinicActive(
	db: DbOrTx,
	clinicId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(clinics)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(clinics.id, clinicId));
}
