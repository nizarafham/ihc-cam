import { TransactionRollbackError } from 'drizzle-orm/errors';
import { afterAll } from 'vitest';
import { createDb, type Db, type Tx } from '../create-db.ts';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL belum diisi');

let queryCount = 0;

export const { db: testDb, pool: testPool } = createDb(url, {
	logger: { logQuery: () => void queryCount++ }
});

afterAll(async () => {
	await testPool.end();
});

let activeTx: Tx | null = null;

// Service memakai `db` global. Test service mengganti modul db dengan proxy ini lewat vi.mock,
// supaya query service ikut transaksi rollback yang sedang berjalan (db.transaction menjadi savepoint).
export const serviceDb = new Proxy({} as Db, {
	get(_target, property) {
		const target = activeTx ?? testDb;
		const value: unknown = Reflect.get(target, property);
		if (typeof value !== 'function') return value;
		return (value as (...args: unknown[]) => unknown).bind(target);
	}
});

// Setiap test berjalan di transaksi yang selalu di-rollback, jadi DB test tetap bersih.
export async function withRollback(run: (tx: Tx) => Promise<void>): Promise<void> {
	try {
		await testDb.transaction(async (tx) => {
			activeTx = tx;
			try {
				await run(tx);
			} finally {
				activeTx = null;
			}
			tx.rollback();
		});
	} catch (cause) {
		if (!(cause instanceof TransactionRollbackError)) throw cause;
	}
}

export async function countQueries(run: () => Promise<unknown>): Promise<number> {
	const before = queryCount;
	await run();
	return queryCount - before;
}
