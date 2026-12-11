// Cek scope dan hak aksi kunjungan. Dipakai semua service encounter, dispensing, dan letter.
import { grantCoversCompany } from '#lib/features/account/grants.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { ConflictError, NotFoundError } from '#lib/server/errors.ts';
import type { EncounterStatus } from './constants.ts';
import { encounterPermissions, type EncounterPermissions } from './permissions.ts';
import * as repository from './repository.server.ts';

const NOT_ALLOWED_MESSAGE =
	'Aksi ini tidak bisa dilakukan pada status kunjungan sekarang. Muat ulang halaman.';

type Row = { companyId: string; status: string; doctorId: string | null };

// Scope dicek per pasangan role dan perusahaan (D-40). Di luar scope dijawab 404 (ERR-17).
function withPermissions<T extends Row>(actor: Actor, row: T | undefined) {
	const roles = row
		? actor.grants
				.filter((grant) => grantCoversCompany(grant, row.companyId))
				.map((grant) => grant.role)
		: [];
	if (!row || roles.length === 0) throw new NotFoundError();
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
