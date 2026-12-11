import { GRANTABLE_ROLES, ROLE_SCOPE_KIND, ROLES, SCOPE_KIND, type Role } from './constants.ts';

export type Grant =
	| { role: Role; kind: typeof SCOPE_KIND.GLOBAL }
	| { role: Role; kind: typeof SCOPE_KIND.COMPANY; companyIds: readonly string[] };

export type GrantRow = { role: string; companyId: string | null };

// Satu grant per role. Role berscope perusahaan tanpa baris scope tetap tercatat dengan daftar kosong (default-deny).
export function buildGrants(rows: readonly GrantRow[]): Grant[] {
	const companiesByRole = new Map<Role, Set<string>>();
	for (const row of rows) {
		if (!isRole(row.role)) continue;
		const companies = companiesByRole.get(row.role) ?? new Set<string>();
		if (row.companyId) companies.add(row.companyId);
		companiesByRole.set(row.role, companies);
	}

	return [...companiesByRole].map(([role, companies]) =>
		ROLE_SCOPE_KIND[role] === SCOPE_KIND.GLOBAL
			? { role, kind: SCOPE_KIND.GLOBAL }
			: { role, kind: SCOPE_KIND.COMPANY, companyIds: [...companies] }
	);
}

export function grantsForRoles(grants: readonly Grant[], roles: readonly Role[]): Grant[] {
	return grants.filter((grant) => roles.includes(grant.role));
}

export function grantCoversCompany(grant: Grant, companyId: string): boolean {
	if (grant.kind === SCOPE_KIND.GLOBAL) return true;
	return grant.companyIds.includes(companyId);
}

export type CompanyFilter = { all: true } | { all: false; companyIds: string[] };

// Gabungan scope dari grant yang sudah disaring ke role yang dibutuhkan aksi.
export function companyFilterOf(grants: readonly Grant[]): CompanyFilter {
	if (grants.some((grant) => grant.kind === SCOPE_KIND.GLOBAL)) return { all: true };
	const companyIds = new Set<string>();
	for (const grant of grants) {
		if (grant.kind === SCOPE_KIND.COMPANY) grant.companyIds.forEach((id) => companyIds.add(id));
	}
	return { all: false, companyIds: [...companyIds] };
}

// Grant milik pemberi yang mengizinkan pemberian `role` di `companyId` (D-46), atau undefined.
export function grantAllowingGrant(
	grants: readonly Grant[],
	role: Role,
	companyId: string | null
): Grant | undefined {
	const targetIsGlobal = ROLE_SCOPE_KIND[role] === SCOPE_KIND.GLOBAL;
	return grants.find((grant) => {
		if (!GRANTABLE_ROLES[grant.role].includes(role)) return false;
		if (targetIsGlobal) return grant.kind === SCOPE_KIND.GLOBAL;
		return companyId !== null && grantCoversCompany(grant, companyId);
	});
}

export function grantableRoles(grants: readonly Grant[]): Role[] {
	const roles = new Set(grants.flatMap((grant) => GRANTABLE_ROLES[grant.role]));
	return ROLES.filter((role) => roles.has(role));
}

// Pemberi boleh mengelola user target hanya jika setiap akses target bisa ia berikan sendiri.
// Mencegah Admin IHC menonaktifkan user yang juga bertugas di perusahaan lain atau ber-role lain.
export function canManageAllAccess(
	grants: readonly Grant[],
	targetAccess: readonly { role: Role; companyId: string | null }[]
): boolean {
	return targetAccess.every(
		(access) => grantAllowingGrant(grants, access.role, access.companyId) !== undefined
	);
}

export function isRole(value: string): value is Role {
	return (ROLES as readonly string[]).includes(value);
}
