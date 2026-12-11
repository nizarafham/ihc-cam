import { existsSync } from 'node:fs';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { createDb } from '../create-db.ts';

// Menyamakan skema ihc_test dengan migrasi terbaru sebelum test integrasi berjalan.
export default async function setup() {
	if (existsSync('.env')) process.loadEnvFile('.env');
	const url = process.env.TEST_DATABASE_URL;
	if (!url) throw new Error('TEST_DATABASE_URL belum diisi');
	if (url === process.env.DATABASE_URL) {
		throw new Error('TEST_DATABASE_URL harus berbeda dari DATABASE_URL');
	}

	const { db, pool } = createDb(url);
	try {
		await migrate(db, { migrationsFolder: 'drizzle' });
	} finally {
		await pool.end();
	}
}
