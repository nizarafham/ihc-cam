import { drizzle } from 'drizzle-orm/mysql2';
import type { Logger } from 'drizzle-orm/logger';
import mysql from 'mysql2/promise';

// Dipisah dari index.ts supaya test dan script bisa membuat koneksi ke DB lain tanpa $app/env.
export function createDb(url: string, options: { logger?: Logger } = {}) {
	const pool = mysql.createPool({ uri: url, timezone: 'Z' });
	// Zona sesi MySQL lokal bisa bukan UTC (mis. SYSTEM = WIB); CURRENT_TIMESTAMP harus tetap UTC.
	pool.pool.on('connection', (connection) => {
		connection.query("SET time_zone = '+00:00'");
	});
	const db = drizzle(pool, { mode: 'default', casing: 'snake_case', logger: options.logger });
	return { db, pool };
}

export type Db = ReturnType<typeof createDb>['db'];
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOrTx = Db | Tx;
