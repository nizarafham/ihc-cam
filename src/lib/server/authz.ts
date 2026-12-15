import { error, redirect } from '@sveltejs/kit';
import type { Role } from '#lib/features/account/constants.ts';
import {
	companyFilterOf,
	grantCoversCompany,
	grantsForRoles,
	type CompanyFilter,
	type Grant
} from '#lib/features/account/grants.ts';

export type Actor = { userId: string; grants: Grant[] };

type AuthLocals = Pick<App.Locals, 'user' | 'grants'>;

export function requireUser(locals: AuthLocals): App.AuthUser {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

// Semua role milik user. Hanya untuk data yang menyaring role-nya sendiri, seperti notifikasi (D-83).
export function requireActor(locals: AuthLocals): Actor {
	return { userId: requireUser(locals).id, grants: locals.grants };
}

// Mengembalikan hanya grant untuk role yang dibutuhkan aksi. Scope dari role lain milik user yang sama tidak ikut (D-40).
export function requireRole(locals: AuthLocals, roles: Role | readonly Role[]): Actor {
	const user = requireUser(locals);
	const required = typeof roles === 'string' ? [roles] : roles;
	const grants = grantsForRoles(locals.grants, required);
	if (grants.length === 0) error(403, 'Anda tidak memiliki akses ke halaman ini.');
	return { userId: user.id, grants };
}

// Di luar scope dijawab 404 supaya keberadaan data pihak lain tidak terungkap (ERR-17).
export function requireScope(actor: Actor, companyId: string): void {
	if (actor.grants.some((grant) => grantCoversCompany(grant, companyId))) return;
	error(404, 'Data tidak ditemukan.');
}

export function companyFilter(actor: Actor): CompanyFilter {
	return companyFilterOf(actor.grants);
}
