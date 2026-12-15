// Cek scope dan hak aksi kunjungan. Dipakai semua service encounter, dispensing, dan letter.
import { grantCoversCompany } from '#lib/features/account/grants.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { ConflictError, NotFoundError, OutOfScopeError } from '#lib/server/errors.ts';
import { AUDIT_ENTITY, type EncounterStatus } from './constants.ts';
import { encounterPermissions, type EncounterPermissions } from './permissions.ts';
import * as repository from './repository.server.ts';

const NOT_ALLOWED_MESSAGE =
	'Aksi ini tidak bisa dilakukan pada status kunjungan sekarang. Muat ulang halaman.';

type Row = {
	id: number;
	companyId: string;
	status: string;
	doctorId: string | null;
	patientCompanyId?: string;
};

const rolesFor = (actor: Actor, companyId: string) =>
	actor.grants.filter((grant) => grantCoversCompany(grant, companyId)).map((grant) => grant.role);

// Pasien yang pindah perusahaan: klinik barunya membaca kunjungan lama tanpa bisa mengubahnya (D-70).
function readsAsNewClinic(actor: Actor, row: Row): boolean {
	if (!row.patientCompanyId || row.patientCompanyId === row.companyId) return false;
	return rolesFor(actor, row.patientCompanyId).some((role) => CLINICAL_ROLES.includes(role));
}

// Scope dicek per pasangan role dan perusahaan (D-40). Di luar scope dijawab 404 (ERR-17).
// Hak aksi hanya dari role di perusahaan kunjungan itu.
function withPermissions<T extends Row>(actor: Actor, row: T | undefined) {
	if (!row) throw new NotFoundError();
	const roles = rolesFor(actor, row.companyId);
	if (roles.length === 0 && !readsAsNewClinic(actor, row)) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.ENCOUNTER,
			entityId: row.id,
			companyId: row.companyId
		});
	}
	const status = row.status as EncounterStatus;
	const permissions = encounterPermissions(
		{ status, doctorId: row.doctorId },
		{ userId: actor.userId, roles }
	);
	return { ...row, status, permissions };
}

// Dipanggil pertama di setiap transaksi yang mengubah kunjungan, supaya aksi bersamaan antre.
export async function lockEncounter(tx: Tx, actor: Actor, encounterId: number) {
	return withPermissions(actor, await repository.lockEncounter(tx, encounterId));
}

export async function requireEncounter(db: DbOrTx, actor: Actor, encounterId: number) {
	return withPermissions(actor, await repository.findEncounterById(db, encounterId));
}

export type LockedEncounter = Awaited<ReturnType<typeof lockEncounter>>;

export function requirePermission(
	encounter: { permissions: EncounterPermissions },
	key: keyof EncounterPermissions
) {
	requireAllowed(encounter.permissions[key]);
}

export function requireAllowed(isAllowed: boolean) {
	if (!isAllowed) throw new ConflictError(NOT_ALLOWED_MESSAGE);
}
