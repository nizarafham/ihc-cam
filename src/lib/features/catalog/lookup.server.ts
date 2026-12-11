// Dipakai service fitur lain (penerimaan, permintaan, stok) untuk memvalidasi item dan satuan di dalam transaksinya.
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { ValidationError } from '#lib/server/errors.ts';
import { toBaseQty } from './conversion.ts';
import * as repository from './repository.server.ts';

export type ItemForUse = Awaited<ReturnType<typeof repository.listItemsByIds>>[number];
export type ItemUnitForUse = Awaited<ReturnType<typeof repository.listItemUnitsByIds>>[number];

export type UnitLine = { itemId: number; itemUnitId: number; qty: number };
export type ResolvedUnitLine = { item: ItemForUse; itemUnit: ItemUnitForUse; qtyBase: number };

export async function loadItems(db: DbOrTx, itemIds: number[]): Promise<Map<number, ItemForUse>> {
	const rows = await repository.listItemsByIds(db, [...new Set(itemIds)]);
	return new Map(rows.map((row) => [row.id, row]));
}

// Satuan harus milik item dan aktif. Jumlah diubah ke satuan dasar (D-47).
// Item nonaktif hanya diterima untuk pengeluaran stoknya, misalnya retur atau penyesuaian kurang (D-58).
// Setiap baris input dikembalikan beserta item, satuan, dan jumlah dalam satuan dasar.
export async function resolveUnitLines<T extends UnitLine>(
	db: DbOrTx,
	lines: T[],
	options: { allowInactiveItems?: boolean } = {}
): Promise<(T & ResolvedUnitLine)[]> {
	const [items, itemUnits] = await Promise.all([
		loadItems(
			db,
			lines.map((line) => line.itemId)
		),
		repository.listItemUnitsByIds(db, [...new Set(lines.map((line) => line.itemUnitId))])
	]);
	const unitById = new Map(itemUnits.map((row) => [row.id, row]));

	return lines.map((line) => {
		const item = items.get(line.itemId);
		if (!item || (!item.isActive && !options.allowInactiveItems)) {
			throw new ValidationError('Ada item yang tidak ditemukan atau sudah nonaktif.');
		}
		const itemUnit = unitById.get(line.itemUnitId);
		if (!itemUnit || itemUnit.itemId !== item.id || !itemUnit.isActive) {
			throw new ValidationError(`Satuan untuk ${item.name} tidak valid.`);
		}
		return { ...line, item, itemUnit, qtyBase: toBaseQty(line.qty, itemUnit.factor) };
	});
}
