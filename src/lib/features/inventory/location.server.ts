import { grantCoversCompany, type Grant } from '#lib/features/account/grants.ts';
import { SCOPE_KIND } from '#lib/features/account/constants.ts';
import { AUDIT_ENTITY } from '#lib/features/audit/constants.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { NotFoundError, OutOfScopeError } from '#lib/server/errors.ts';
import { LOCATION_KIND, WAREHOUSE_CODE, WAREHOUSE_NAME } from './constants.ts';
import * as repository from './repository.server.ts';

export type Location = {
	id: number;
	kind: string;
	companyId: string | null;
	clinicName: string | null;
};

// Dipanggil saat klinik dibuat, di transaksi yang sama (D-41).
export async function createClinicLocation(
	tx: Tx,
	clinicId: number,
	createdBy: string | null
): Promise<number> {
	return repository.insertLocation(tx, { kind: LOCATION_KIND.CLINIC, clinicId, createdBy });
}

export async function requireWarehouseId(db: DbOrTx): Promise<number> {
	const id = await repository.findWarehouseId(db);
	if (!id) throw new Error('Lokasi gudang CAM belum ada. Jalankan migrasi.');
	return id;
}

// Setiap klinik punya satu lokasi stok sejak dibuat (D-41).
export async function requireClinicLocationId(db: DbOrTx, clinicId: number): Promise<number> {
	const id = await repository.findClinicLocationId(db, clinicId);
	if (!id) throw new Error(`Lokasi stok klinik ${clinicId} belum ada`);
	return id;
}

export function locationName(location: { kind: string; clinicName: string | null }): string {
	if (location.kind === LOCATION_KIND.CAM_WAREHOUSE) return WAREHOUSE_NAME;
	return location.clinicName ?? '-';
}

// Kode di nomor dokumen stok: ID perusahaan untuk IHC, CAM untuk gudang (D-79, D-80).
export function locationCode(location: { kind: string; companyId: string | null }): string {
	if (location.kind === LOCATION_KIND.CAM_WAREHOUSE) return WAREHOUSE_CODE;
	if (!location.companyId) throw new Error('Lokasi IHC tanpa ID perusahaan');
	return location.companyId;
}

// Gudang CAM hanya untuk role global; lokasi klinik mengikuti scope perusahaan (D-44).
export function canAccessLocation(grants: readonly Grant[], location: Location): boolean {
	if (location.kind === LOCATION_KIND.CAM_WAREHOUSE) {
		return grants.some((grant) => grant.kind === SCOPE_KIND.GLOBAL);
	}
	const { companyId } = location;
	if (!companyId) return false;
	return grants.some((grant) => grantCoversCompany(grant, companyId));
}

// Di luar scope dijawab 404 supaya keberadaan lokasi lain tidak terungkap (ERR-17).
export async function findAccessibleLocation(
	db: DbOrTx,
	actor: Actor,
	locationId: number
): Promise<Location> {
	const location = await repository.findLocationById(db, locationId);
	if (!location) throw new NotFoundError();
	if (!canAccessLocation(actor.grants, location)) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.LOCATION,
			entityId: locationId,
			companyId: location.companyId
		});
	}
	return location;
}
