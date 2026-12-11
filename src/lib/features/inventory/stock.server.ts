// Baca stok per batch untuk service fitur lain (pengiriman FEFO, retur), bisa di dalam transaksinya.
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import * as repository from './repository.server.ts';

export type { BatchStockRow } from './repository.server.ts';

export async function listBatchStock(db: DbOrTx, locationId: number, itemIds: number[]) {
	return repository.listBatchStock(db, locationId, [...new Set(itemIds)]);
}

export async function listBatchesByIds(db: DbOrTx, batchIds: number[]) {
	return repository.selectBatchesByIds(db, [...new Set(batchIds)]);
}
