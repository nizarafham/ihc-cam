// Stok minimum dummy untuk `pnpm db:seed` (D-54). Hanya dipanggil dari scripts/seed.ts.
import { SEED_REASON } from '#lib/features/account/seed.server.ts';
import type { SeededItems } from '#lib/features/catalog/seed.server.ts';
import { recordAudit } from '#lib/server/audit.ts';
import type { Db } from '#lib/server/db/create-db.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';

const SEED_MINIMUMS = [
	{ code: 'OBT-001', minQty: 100 },
	{ code: 'OBT-002', minQty: 60 },
	{ code: 'BHP-002', minQty: 20 }
];

// Minimum yang sudah ada tidak ditimpa, supaya nilai yang diubah Farmasi CAM tetap.
export async function seedStockMinimums(
	db: Db,
	options: { companyId: string; items: SeededItems }
): Promise<{ created: number }> {
	return db.transaction(async (tx) => {
		const [location] = await repository.listLocations(tx, { companyIds: [options.companyId] });
		if (!location) throw new Error(`Lokasi klinik ${options.companyId} belum ada`);
		const existing = await repository.listMinimumItemIds(tx, location.id);
		const minimums = SEED_MINIMUMS.map((seed) => {
			const item = options.items.get(seed.code);
			if (!item) throw new Error(`Item seed ${seed.code} tidak ada`);
			return { itemId: item.itemId, locationId: location.id, minQty: seed.minQty };
		}).filter((minimum) => !existing.includes(minimum.itemId));
		await Promise.all(
			minimums.map(async (minimum) => {
				await repository.upsertMinimum(tx, minimum, null);
				await recordAudit(tx, {
					actorUserId: null,
					actorRole: null,
					action: AUDIT_ACTION.STOCK_MINIMUM_SET,
					entityType: AUDIT_ENTITY.STOCK_MINIMUM,
					entityId: `${minimum.itemId}:${minimum.locationId}`,
					companyId: options.companyId,
					after: { minQty: minimum.minQty },
					reason: SEED_REASON
				});
			})
		);
		return { created: minimums.length };
	});
}
