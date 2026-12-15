import { hashPassword } from 'better-auth/crypto';
import { createClinicLocation } from '#lib/features/inventory/location.server.ts';
import { recordAudit } from '#lib/server/audit.ts';
import { listWindow, type Paging } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import {
	ConflictError,
	ForbiddenError,
	NotFoundError,
	OutOfScopeError,
	ValidationError
} from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, ROLE_SCOPE_KIND, SCOPE_KIND, type Role } from './constants.ts';
import {
	buildGrants,
	canManageAllAccess,
	companyFilterOf,
	grantAllowingGrant,
	isRole,
	type CompanyFilter,
	type Grant
} from './grants.ts';
import * as repository from './repository.server.ts';
import type { AccessInput, ClinicInput, CreateUserInput } from './schema.ts';

export type Access = { role: Role; companyId: string | null; companyName: string | null };

type RequestContext = { requestId: string };

export async function getGrantsForUser(userId: string): Promise<Grant[]> {
	return buildGrants(await repository.selectGrantRows(db, userId));
}

// Penerima notifikasi (D-83): user aktif dengan role itu. companyId null untuk role global.
export async function listActiveUserIds(
	dbOrTx: DbOrTx,
	target: { role: Role; companyId: string | null }
): Promise<string[]> {
	const rows = await repository.listActiveUserIds(dbOrTx, target);
	return rows.map((row) => row.id);
}

export async function listUsers(actor: Actor, query: { search: string; paging: Paging }) {
	const filter = companyFilterOf(actor.grants);
	if (!filter.all && filter.companyIds.length === 0) return { users: [], total: 0 };

	const listFilter = {
		companyIds: filter.all ? null : filter.companyIds,
		search: query.search
	};
	const [rows, total] = await Promise.all([
		repository.listUsers(db, { ...listFilter, ...listWindow(query.paging) }),
		repository.countUsers(db, listFilter)
	]);
	if (rows.length === 0) return { users: [], total };

	const accessRows = await repository.listAccessForUsers(
		db,
		rows.map((row) => row.id)
	);
	const users = rows.map((row) => ({
		...row,
		access: visibleAccess(filter, toAccess(accessRows.filter((access) => access.userId === row.id)))
	}));
	return { users, total };
}

// Akun sendiri: semua akses aktif milik user ini, tanpa saringan scope seperti halaman admin.
export async function getOwnProfile(userId: string) {
	const [user, accessRows] = await Promise.all([
		repository.findUserById(db, userId),
		repository.listAccessForUsers(db, [userId])
	]);
	if (!user) throw new NotFoundError();
	return { user, access: toAccess(accessRows) };
}

export async function getUserDetail(actor: Actor, userId: string) {
	const [user, accessRows] = await Promise.all([
		repository.findUserById(db, userId),
		repository.listAccessForUsers(db, [userId])
	]);
	if (!user) throw new NotFoundError();

	const filter = companyFilterOf(actor.grants);
	const access = toAccess(accessRows);
	if (!isVisible(filter, access)) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.USER,
			entityId: userId,
			companyId: access.find((item) => item.companyId)?.companyId ?? null
		});
	}

	return {
		user,
		access: visibleAccess(filter, access),
		canManage: user.id !== actor.userId && canManageAllAccess(actor.grants, access)
	};
}

export async function createUser(
	actor: Actor,
	input: CreateUserInput,
	context: RequestContext
): Promise<string> {
	const companyId = companyIdFor(input.role, input.companyId);
	const grantor = grantAllowingGrant(actor.grants, input.role, companyId);
	if (!grantor) throw new ForbiddenError();
	if (companyId) await requireActiveClinic(companyId);

	const email = input.email.toLowerCase();
	if (await repository.findUserIdByEmail(db, email)) throw emailTakenError();

	const passwordHash = await hashPassword(input.password);
	const userId = crypto.randomUUID();
	const now = new Date();

	try {
		await db.transaction(async (tx) => {
			await repository.insertUser(tx, { id: userId, name: input.name, email, now });
			await repository.insertCredentialAccount(tx, {
				id: crypto.randomUUID(),
				userId,
				passwordHash,
				now
			});
			const userRoleId = await repository.insertUserRole(tx, {
				userId,
				role: input.role,
				createdBy: actor.userId
			});
			if (companyId) await repository.insertScope(tx, userRoleId, companyId);
			await recordAudit(tx, {
				actorUserId: actor.userId,
				actorRole: grantor.role,
				action: AUDIT_ACTION.USER_CREATED,
				entityType: AUDIT_ENTITY.USER,
				entityId: userId,
				companyId,
				after: { name: input.name, email, role: input.role, companyId },
				requestId: context.requestId
			});
		});
	} catch (cause) {
		if (isDuplicateKeyError(cause)) throw emailTakenError(cause);
		throw cause;
	}
	return userId;
}

export async function grantAccess(
	actor: Actor,
	userId: string,
	input: AccessInput,
	context: RequestContext
): Promise<void> {
	const companyId = companyIdFor(input.role, input.companyId);
	const grantor = grantAllowingGrant(actor.grants, input.role, companyId);
	if (!grantor) throw new ForbiddenError();

	const detail = await getUserDetail(actor, userId);
	if (!detail.user.isActive) throw new ValidationError('Akun ini nonaktif. Aktifkan dulu.');
	if (companyId) await requireActiveClinic(companyId);

	try {
		await db.transaction(async (tx) => {
			const existing = await repository.findUserRole(tx, userId, input.role);
			const userRoleId =
				existing?.id ??
				(await repository.insertUserRole(tx, {
					userId,
					role: input.role,
					createdBy: actor.userId
				}));
			if (existing && !existing.isActive) {
				await repository.setUserRoleActive(tx, existing.id, true, actor.userId);
			}
			if (existing?.isActive && !companyId) throw accessExistsError();
			if (companyId) await repository.insertScope(tx, userRoleId, companyId);
			await recordAudit(tx, {
				actorUserId: actor.userId,
				actorRole: grantor.role,
				action: AUDIT_ACTION.ACCESS_GRANTED,
				entityType: AUDIT_ENTITY.USER,
				entityId: userId,
				companyId,
				after: { role: input.role, companyId },
				requestId: context.requestId
			});
		});
	} catch (cause) {
		if (isDuplicateKeyError(cause)) throw accessExistsError(cause);
		throw cause;
	}
}

export async function revokeAccess(
	actor: Actor,
	userId: string,
	input: AccessInput,
	context: RequestContext
): Promise<void> {
	if (userId === actor.userId) throw new ValidationError('Anda tidak bisa mencabut akses sendiri.');
	const companyId = companyIdFor(input.role, input.companyId);
	const grantor = grantAllowingGrant(actor.grants, input.role, companyId);
	if (!grantor) throw new ForbiddenError();
	await getUserDetail(actor, userId);

	await db.transaction(async (tx) => {
		const userRole = await repository.findUserRole(tx, userId, input.role);
		if (!userRole?.isActive) throw new NotFoundError();
		if (companyId) {
			const removed = await repository.deleteScope(tx, userRole.id, companyId);
			if (removed === 0) throw new NotFoundError();
		}
		const remainingScopes = companyId ? await repository.countScopes(tx, userRole.id) : 0;
		if (remainingScopes === 0) {
			await repository.setUserRoleActive(tx, userRole.id, false, actor.userId);
		}
		await recordAudit(tx, {
			actorUserId: actor.userId,
			actorRole: grantor.role,
			action: AUDIT_ACTION.ACCESS_REVOKED,
			entityType: AUDIT_ENTITY.USER,
			entityId: userId,
			companyId,
			before: { role: input.role, companyId },
			requestId: context.requestId
		});
	});
}

export async function setUserActive(
	actor: Actor,
	userId: string,
	isActive: boolean,
	context: RequestContext
): Promise<void> {
	const detail = await getUserDetail(actor, userId);
	if (!detail.canManage) throw new ForbiddenError();
	if (detail.user.isActive === isActive) return;

	await db.transaction(async (tx) => {
		await repository.setUserActive(tx, userId, isActive);
		// Sesi yang sudah ada ikut dicabut supaya penonaktifan langsung berlaku.
		if (!isActive) await repository.deleteSessionsOfUser(tx, userId);
		await recordAudit(tx, {
			actorUserId: actor.userId,
			actorRole: actor.grants[0]?.role ?? null,
			action: isActive ? AUDIT_ACTION.USER_REACTIVATED : AUDIT_ACTION.USER_DEACTIVATED,
			entityType: AUDIT_ENTITY.USER,
			entityId: userId,
			before: { isActive: !isActive },
			after: { isActive },
			requestId: context.requestId
		});
	});
}

// Perusahaan yang boleh dipilih actor saat memberi akses.
export async function listCompanyOptions(actor: Actor) {
	const filter = companyFilterOf(actor.grants);
	if (!filter.all && filter.companyIds.length === 0) return [];
	return repository.listClinics(db, {
		companyIds: filter.all ? null : filter.companyIds,
		activeOnly: true
	});
}

// Nama IHC dari filter `ihc`, untuk ditulis di laporan. ID di luar scope actor tidak dijawab namanya.
export async function companyNameFor(actor: Actor, companyId: string | null) {
	if (!companyId) return null;
	const companies = await listCompanyOptions(actor);
	return companies.find((company) => company.companyId === companyId)?.name ?? companyId;
}

// Versi berhalaman dari listCompanyOptions, untuk tabel per perusahaan yang bisa panjang.
export async function listCompanyOptionPage(
	actor: Actor,
	{ search, paging }: { search: string; paging: Paging }
) {
	const filter = companyFilterOf(actor.grants);
	const where = { companyIds: filter.all ? null : filter.companyIds, search };
	const [companies, total] = await Promise.all([
		repository.listClinicOptionPage(db, { ...where, ...listWindow(paging) }),
		repository.countClinicOptions(db, where)
	]);
	return { companies, total };
}

export async function listClinicPage(paging: Paging) {
	const [clinics, total] = await Promise.all([
		repository.listClinicPage(db, listWindow(paging)),
		repository.countClinics(db)
	]);
	return { clinics, total };
}

export async function createClinic(
	actor: Actor,
	input: ClinicInput,
	context: RequestContext
): Promise<void> {
	try {
		await db.transaction(async (tx) => {
			const clinicId = await repository.insertClinic(tx, input, actor.userId);
			await createClinicLocation(tx, clinicId, actor.userId);
			await recordAudit(tx, {
				actorUserId: actor.userId,
				actorRole: actor.grants[0]?.role ?? null,
				action: AUDIT_ACTION.CLINIC_CREATED,
				entityType: AUDIT_ENTITY.CLINIC,
				entityId: String(clinicId),
				companyId: input.companyId,
				after: input,
				requestId: context.requestId
			});
		});
	} catch (cause) {
		if (isDuplicateKeyError(cause)) {
			throw new ConflictError('Perusahaan ini sudah punya IHC (D-44).', { cause });
		}
		throw cause;
	}
}

export async function setClinicActive(
	actor: Actor,
	clinicId: number,
	isActive: boolean,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const clinic = await repository.findClinicById(tx, clinicId);
		if (!clinic) throw new NotFoundError();
		if (clinic.isActive === isActive) return;
		await repository.setClinicActive(tx, clinicId, isActive, actor.userId);
		await recordAudit(tx, {
			actorUserId: actor.userId,
			actorRole: actor.grants[0]?.role ?? null,
			action: AUDIT_ACTION.CLINIC_UPDATED,
			entityType: AUDIT_ENTITY.CLINIC,
			entityId: String(clinicId),
			companyId: clinic.companyId,
			before: { isActive: clinic.isActive },
			after: { isActive },
			requestId: context.requestId
		});
	});
}

function companyIdFor(role: Role, companyId: string): string | null {
	return ROLE_SCOPE_KIND[role] === SCOPE_KIND.COMPANY ? companyId : null;
}

async function requireActiveClinic(companyId: string) {
	const clinic = await repository.findClinicByCompanyId(db, companyId);
	if (!clinic?.isActive) {
		throw new ValidationError('Perusahaan belum punya IHC yang aktif.');
	}
}

function toAccess(
	rows: readonly { role: string; companyId: string | null; companyName: string | null }[]
): Access[] {
	return rows.flatMap((row) =>
		isRole(row.role)
			? [{ role: row.role, companyId: row.companyId, companyName: row.companyName }]
			: []
	);
}

function isVisible(filter: CompanyFilter, access: readonly Access[]): boolean {
	if (filter.all) return true;
	return access.some(
		(item) => item.companyId !== null && filter.companyIds.includes(item.companyId)
	);
}

// Actor berscope perusahaan tidak melihat akses user di perusahaan lain.
function visibleAccess(filter: CompanyFilter, access: Access[]): Access[] {
	if (filter.all) return access;
	return access.filter(
		(item) => item.companyId !== null && filter.companyIds.includes(item.companyId)
	);
}

function emailTakenError(cause?: unknown) {
	return new ConflictError(
		'Email sudah dipakai akun lain. Hubungi Superadmin jika orang yang sama butuh akses tambahan.',
		{ cause }
	);
}

function accessExistsError(cause?: unknown) {
	return new ConflictError('Akses ini sudah dimiliki user tersebut.', { cause });
}
