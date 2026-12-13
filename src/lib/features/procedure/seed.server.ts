// Tindakan dan harga dummy untuk `pnpm db:seed`. Hanya dipanggil dari scripts/seed.ts.
import { SEED_REASON } from '#lib/features/account/seed.server.ts';
import { recordAudits } from '#lib/server/audit.ts';
import type { Db } from '#lib/server/db/create-db.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';

// Harga untuk [perusahaan pertama, perusahaan kedua]. '0.00' berarti gratis.
const SEED_PROCEDURES: { code: string; name: string; prices: readonly [string, string] }[] = [
	{ code: 'TND-001', name: 'Jahit luka', prices: ['50000.00', '75000.00'] },
	{ code: 'TND-002', name: 'Nebulizer', prices: ['35000.00', '40000.00'] },
	{ code: 'TND-003', name: 'Ganti perban', prices: ['0.00', '15000.00'] },
	{ code: 'TND-004', name: 'Cek gula darah', prices: ['20000.00', '25000.00'] }
];

// Hanya menambah tindakan dan harga yang belum ada. Yang sudah ada tidak diubah.
export async function seedProcedures(
	db: Db,
	options: { actorUserId: string; companyIds: readonly [string, string] }
): Promise<{ created: number; prices: number }> {
	return db.transaction(async (tx) => {
		const codes = SEED_PROCEDURES.map((seed) => seed.code);
		const existing = await repository.listProceduresByCodes(tx, codes);
		const ids = new Map(existing.map((row) => [row.code, row.id]));
		const missing = SEED_PROCEDURES.filter((seed) => !ids.has(seed.code));
		const inserted = await Promise.all(
			missing.map(async ({ code, name }) => {
				const procedureId = await repository.insertProcedure(tx, { code, name }, null);
				return [code, procedureId, name] as const;
			})
		);
		inserted.forEach(([code, procedureId]) => ids.set(code, procedureId));
		const idOf = (code: string) => {
			const procedureId = ids.get(code);
			if (procedureId === undefined) throw new Error(`Tindakan seed ${code} tidak ada`);
			return procedureId;
		};

		const current = await repository.listCurrentPrices(tx, {
			procedureIds: [...ids.values()],
			companyIds: [...options.companyIds]
		});
		const priced = new Set(current.map((row) => `${row.companyId}:${row.procedureId}`));
		const prices = SEED_PROCEDURES.flatMap((seed) =>
			options.companyIds.map((companyId, index) => ({
				companyId,
				procedureId: idOf(seed.code),
				unitPrice: seed.prices[index] ?? seed.prices[0],
				createdBy: options.actorUserId
			}))
		).filter((row) => !priced.has(`${row.companyId}:${row.procedureId}`));
		await repository.insertPrices(tx, prices);

		const seedAudit = { actorUserId: null, actorRole: null, reason: SEED_REASON };
		await recordAudits(tx, [
			...inserted.map(([code, procedureId, name]) => ({
				...seedAudit,
				action: AUDIT_ACTION.PROCEDURE_CREATED,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(procedureId),
				after: { code, name }
			})),
			...prices.map((row) => ({
				...seedAudit,
				action: AUDIT_ACTION.PROCEDURE_PRICE_SET,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(row.procedureId),
				companyId: row.companyId,
				after: { unitPrice: row.unitPrice }
			}))
		]);
		return { created: inserted.length, prices: prices.length };
	});
}
