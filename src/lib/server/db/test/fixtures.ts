import type { Role } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { ITEM_TYPE } from '#lib/features/catalog/constants.ts';
import { LOCATION_KIND } from '#lib/features/inventory/constants.ts';
import { DEFAULT_SORT, type ListQuery } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '../create-db.ts';
import {
	clinics,
	inventoryItems,
	inventoryLocations,
	itemUnits,
	units,
	user
} from '../schema/index.ts';

// Data dummy untuk test integrasi. Insert langsung ke tabel supaya test satu fitur tidak
// bergantung pada repository fitur lain.

// Satu halaman berisi 50 baris, untuk test jumlah query.
export const TEST_LIST: ListQuery = {
	paging: { page: 1, pageSize: 50, sort: DEFAULT_SORT },
	range: { from: null, until: null }
};

const shortId = () => crypto.randomUUID().slice(0, 8);

function firstId(rows: { id: number }[]): number {
	const [row] = rows;
	if (!row) throw new Error('Insert tidak mengembalikan id');
	return row.id;
}

export async function insertTestUser(tx: Tx): Promise<string> {
	const id = crypto.randomUUID();
	const now = new Date();
	await tx.insert(user).values({
		id,
		name: 'Pengguna Test',
		email: `${id}@ihc.test`,
		createdAt: now,
		updatedAt: now
	});
	return id;
}

export async function insertTestActor(
	tx: Tx,
	role: Role,
	companyId: string | null = null
): Promise<Actor> {
	const userId = await insertTestUser(tx);
	return { userId, grants: buildGrants([{ role, companyId }]) };
}

// Acak, karena kode klinik unik dan ID perusahaan di test bisa lebih dari 10 karakter.
export const testClinicCode = () =>
	`T${crypto.randomUUID().replaceAll('-', '').slice(0, 9).toUpperCase()}`;

// Untuk baris dokumen yang diisi langsung ke tabel, tanpa service penomoran.
export const testDocumentNumber = () => crypto.randomUUID();

export async function insertTestClinic(tx: Tx, companyId: string) {
	const code = testClinicCode();
	const clinicId = firstId(
		await tx
			.insert(clinics)
			.values({
				companyId,
				companyName: `PT ${companyId}`,
				name: `Klinik ${companyId}`,
				code
			})
			.$returningId()
	);
	const locationId = firstId(
		await tx
			.insert(inventoryLocations)
			.values({ kind: LOCATION_KIND.CLINIC, clinicId })
			.$returningId()
	);
	return { clinicId, locationId, code };
}

export async function insertTestUnit(tx: Tx, name = `satuan-${shortId()}`): Promise<number> {
	return firstId(await tx.insert(units).values({ name }).$returningId());
}

// Item dengan satuan dasar baru (faktor 1) dan satuan konversi tambahan.
export async function insertTestItem(
	tx: Tx,
	options: { requiresBatch?: boolean; conversions?: number[] } = {}
) {
	const baseUnitId = await insertTestUnit(tx);
	const code = `T-${shortId()}`;
	const itemId = firstId(
		await tx
			.insert(inventoryItems)
			.values({
				itemType: ITEM_TYPE.MEDICATION,
				code,
				name: `Obat ${code}`,
				baseUnitId,
				requiresBatch: options.requiresBatch ?? false
			})
			.$returningId()
	);
	const baseItemUnitId = firstId(
		await tx.insert(itemUnits).values({ itemId, unitId: baseUnitId, factor: 1 }).$returningId()
	);
	const conversionItemUnitIds = await Promise.all(
		(options.conversions ?? []).map(async (factor) => {
			const unitId = await insertTestUnit(tx);
			return firstId(await tx.insert(itemUnits).values({ itemId, unitId, factor }).$returningId());
		})
	);
	return { itemId, baseUnitId, baseItemUnitId, conversionItemUnitIds };
}
