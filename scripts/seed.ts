// Jalankan lewat `pnpm db:seed`. Hanya untuk DB lokal: berisi akun dummy dengan satu password bersama.
import {
	findSeedPharmacistId,
	SEED_CLINICS,
	seedAccounts
} from '../src/lib/features/account/seed.server.ts';
import { seedCatalog, seedPrices } from '../src/lib/features/catalog/seed.server.ts';
import { seedStockMinimums } from '../src/lib/features/inventory/seed.server.ts';
import { seedProcedures } from '../src/lib/features/procedure/seed.server.ts';
import { seedPurchasing } from '../src/lib/features/purchasing/seed.server.ts';
import { createDb } from '../src/lib/server/db/create-db.ts';
import { log } from '../src/lib/server/log.ts';

const url = process.env.DATABASE_URL;
const password = process.env.SEED_PASSWORD;
if (!url) throw new Error('DATABASE_URL belum diisi');
if (!password || password.length < 12)
	throw new Error('SEED_PASSWORD wajib diisi, minimal 12 karakter');

const { db, pool } = createDb(url);
try {
	const accounts = await seedAccounts(db, { password });
	log('info', 'Seed akun selesai', { created: accounts.created });

	const catalog = await seedCatalog(db);
	const pharmacistId = await findSeedPharmacistId(db);
	const purchasing = await seedPurchasing(db, { actorUserId: pharmacistId, items: catalog.items });
	const companyIds = [SEED_CLINICS[0].companyId, SEED_CLINICS[1].companyId] as const;
	const prices = await seedPrices(db, {
		actorUserId: pharmacistId,
		companyIds,
		items: catalog.items
	});
	const minimums = await seedStockMinimums(db, {
		companyId: SEED_CLINICS[0].companyId,
		items: catalog.items
	});
	log('info', 'Seed farmasi dan stok selesai', {
		catalog: catalog.created,
		purchasing: purchasing.created,
		prices: prices.created,
		minimums: minimums.created
	});

	const procedures = await seedProcedures(db, { actorUserId: pharmacistId, companyIds });
	log('info', 'Seed tindakan selesai', procedures);
} finally {
	await pool.end();
}
