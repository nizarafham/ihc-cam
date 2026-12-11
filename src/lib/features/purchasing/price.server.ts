// Dipakai pemberian obat untuk snapshot harga, di dalam transaksinya.
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import * as repository from './repository.server.ts';

// Harga beli terakhir per batch, apa adanya per satuan beli. Batch yang tidak pernah dibeli
// (stok awal) tidak punya entri; metode nilai stok belum dipilih (D-49).
export async function findLatestPrices(db: DbOrTx, batchIds: number[]) {
	const rows = await repository.listLatestPrices(db, [...new Set(batchIds)]);
	return new Map(rows.map((row) => [row.batchId, row]));
}
