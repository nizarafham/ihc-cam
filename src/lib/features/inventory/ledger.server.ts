import type { Tx } from '#lib/server/db/create-db.ts';
import { ValidationError } from '#lib/server/errors.ts';
import type { LedgerTxnType, ReferenceType } from './constants.ts';
import * as repository from './repository.server.ts';
import type { BalanceKey } from './repository.server.ts';

export type LedgerEntry = BalanceKey & {
	qtyDelta: number;
	txnType: LedgerTxnType;
	referenceType: ReferenceType | null;
	referenceId: number | null;
	reason: string | null;
	actorUserId: string;
};

export const INSUFFICIENT_STOCK_MESSAGE = 'Stok tidak cukup. Saldo stok tidak boleh minus.';

const keyOf = (key: BalanceKey) => `${key.locationId}:${key.itemId}:${key.batchId}`;

const compareKeys = (a: BalanceKey, b: BalanceKey) =>
	a.locationId - b.locationId || a.itemId - b.itemId || a.batchId - b.batchId;

// Satu-satunya jalan mengubah stok (BR-018). Parameternya Tx supaya selalu berjalan di dalam transaksi.
// Jumlah query tetap berapa pun banyak entri. Kunci saldo diurutkan supaya urutan lock antar-transaksi
// selalu sama dan tidak terjadi deadlock.
export async function postLedger(tx: Tx, entries: LedgerEntry[]): Promise<void> {
	const moves = entries.filter((entry) => entry.qtyDelta !== 0);
	if (moves.length === 0) return;

	const deltas = new Map<string, number>();
	const keys: BalanceKey[] = [];
	for (const move of moves) {
		const key = keyOf(move);
		if (!deltas.has(key)) {
			keys.push({ locationId: move.locationId, itemId: move.itemId, batchId: move.batchId });
		}
		deltas.set(key, (deltas.get(key) ?? 0) + move.qtyDelta);
	}
	keys.sort(compareKeys);

	await repository.ensureBalanceRows(tx, keys);
	const balances = await repository.lockBalances(tx, keys);
	const updated = balances.map((row) => ({
		id: row.id,
		qty: row.qty + (deltas.get(keyOf(row)) ?? 0)
	}));
	// Stok tidak boleh negatif dalam kondisi apa pun (D-52).
	if (updated.some((row) => row.qty < 0)) throw new ValidationError(INSUFFICIENT_STOCK_MESSAGE);

	await repository.insertLedgerRows(tx, moves);
	await repository.updateBalanceQuantities(tx, updated);
}
