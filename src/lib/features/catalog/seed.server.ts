// Master satuan dan item dummy untuk `pnpm db:seed`. Hanya dipanggil dari scripts/seed.ts.
import { SEED_REASON } from '#lib/features/account/seed.server.ts';
import { recordAudit, recordAudits } from '#lib/server/audit.ts';
import type { Db, Tx } from '#lib/server/db/create-db.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, ITEM_TYPE } from './constants.ts';
import * as repository from './repository.server.ts';

const SEED_UNITS = ['tablet', 'kapsul', 'strip', 'box', 'botol', 'ampul', 'pcs', 'pasang'];

type SeedItem = Omit<repository.ItemValues, 'baseUnitId'> & {
	baseUnit: string;
	conversions: { unit: string; factor: number }[];
};

const medication = { itemType: ITEM_TYPE.MEDICATION, category: null, requiresBatch: true };
const bhp = { itemType: ITEM_TYPE.BHP, genericName: null, dosageForm: null, strength: null };

const SEED_ITEMS: SeedItem[] = [
	{
		...medication,
		code: 'OBT-001',
		name: 'Paracetamol 500 mg',
		genericName: 'Paracetamol',
		dosageForm: 'Tablet',
		strength: '500 mg',
		baseUnit: 'tablet',
		conversions: [
			{ unit: 'strip', factor: 10 },
			{ unit: 'box', factor: 100 }
		]
	},
	{
		...medication,
		code: 'OBT-002',
		name: 'Amoxicillin 500 mg',
		genericName: 'Amoxicillin',
		dosageForm: 'Kapsul',
		strength: '500 mg',
		baseUnit: 'kapsul',
		conversions: [
			{ unit: 'strip', factor: 10 },
			{ unit: 'box', factor: 100 }
		]
	},
	{
		...bhp,
		code: 'BHP-001',
		name: 'Kasa steril',
		category: 'Perawatan luka',
		baseUnit: 'pcs',
		requiresBatch: false,
		conversions: [{ unit: 'box', factor: 10 }]
	},
	{
		...bhp,
		code: 'BHP-002',
		name: 'Sarung tangan',
		category: 'APD',
		baseUnit: 'pasang',
		requiresBatch: false,
		conversions: [{ unit: 'box', factor: 50 }]
	},
	{
		...bhp,
		code: 'BHP-003',
		name: 'Alkohol swab',
		category: 'Perawatan luka',
		baseUnit: 'pcs',
		requiresBatch: true,
		conversions: [{ unit: 'box', factor: 100 }]
	}
];

export type SeededItems = Map<string, { itemId: number; itemUnitIds: Map<string, number> }>;

// Harga dummy per satuan dasar untuk dua perusahaan contoh; perusahaan kedua lebih mahal (D-72).
const SEED_PRICES: { code: string; prices: readonly [string, string] }[] = [
	{ code: 'OBT-001', prices: ['500.00', '800.00'] },
	{ code: 'OBT-002', prices: ['1500.00', '2000.00'] },
	{ code: 'BHP-001', prices: ['2500.00', '3000.00'] },
	{ code: 'BHP-002', prices: ['1500.00', '1800.00'] },
	{ code: 'BHP-003', prices: ['3000.00', '3500.00'] }
];

// Hanya menambah satuan dan item yang belum ada. Item yang sudah ada tidak diubah.
export async function seedCatalog(db: Db): Promise<{ created: number; items: SeededItems }> {
	const codes = SEED_ITEMS.map((item) => item.code);
	const created = await db.transaction(async (tx) => {
		const units = await ensureUnits(tx);
		const existing = await repository.listItemIdsByCodes(tx, codes);
		const missing = SEED_ITEMS.filter((item) => !existing.some((row) => row.code === item.code));
		await Promise.all(missing.map((item) => seedItem(tx, item, units.ids)));
		return units.created + missing.length;
	});
	return { created, items: await loadSeededItems(db, codes) };
}

async function ensureUnits(tx: Tx) {
	const existing = await repository.listUnits(tx, { activeOnly: false });
	const ids = new Map(existing.map((unit) => [unit.name, unit.id]));
	const missing = SEED_UNITS.filter((name) => !ids.has(name));
	const inserted = await Promise.all(
		missing.map(async (name) => {
			const unitId = await repository.insertUnit(tx, { name }, null);
			await auditSeed(tx, AUDIT_ACTION.UNIT_CREATED, AUDIT_ENTITY.UNIT, unitId, { name });
			return [name, unitId] as const;
		})
	);
	inserted.forEach(([name, unitId]) => ids.set(name, unitId));
	return { ids, created: inserted.length };
}

async function seedItem(tx: Tx, seed: SeedItem, unitIds: Map<string, number>) {
	const { baseUnit, conversions, ...values } = seed;
	const item = { ...values, baseUnitId: requireUnitId(unitIds, baseUnit) };
	const itemId = await repository.insertItem(tx, item, null);
	await Promise.all([
		repository.insertItemUnit(tx, { itemId, unitId: item.baseUnitId, factor: 1 }, null),
		...conversions.map((conversion) =>
			repository.insertItemUnit(
				tx,
				{
					itemId,
					unitId: requireUnitId(unitIds, conversion.unit),
					factor: conversion.factor
				},
				null
			)
		),
		auditSeed(tx, AUDIT_ACTION.ITEM_CREATED, AUDIT_ENTITY.ITEM, itemId, { ...item, conversions })
	]);
}

function requireUnitId(unitIds: Map<string, number>, name: string): number {
	const unitId = unitIds.get(name);
	if (!unitId) throw new Error(`Satuan seed "${name}" tidak ada`);
	return unitId;
}

async function auditSeed(tx: Tx, action: string, entityType: string, id: number, after: unknown) {
	await recordAudit(tx, {
		actorUserId: null,
		actorRole: null,
		action,
		entityType,
		entityId: String(id),
		after,
		reason: SEED_REASON
	});
}

async function loadSeededItems(db: Db, codes: string[]): Promise<SeededItems> {
	const items = await repository.listItemIdsByCodes(db, codes);
	const itemUnits = await repository.listItemUnits(
		db,
		items.map((item) => item.id)
	);
	return new Map(
		items.map((item) => {
			const active = itemUnits.filter((row) => row.itemId === item.id && row.isActive);
			const itemUnitIds = new Map(active.map((row) => [row.unitName, row.id]));
			return [item.code, { itemId: item.id, itemUnitIds }];
		})
	);
}

// Hanya mengisi harga yang belum ada untuk perusahaan dan item itu.
export async function seedPrices(
	db: Db,
	options: { actorUserId: string; companyIds: readonly [string, string]; items: SeededItems }
): Promise<{ created: number }> {
	return db.transaction(async (tx) => {
		const itemIds = [...options.items.values()].map((item) => item.itemId);
		const existing = await repository.listCurrentPrices(tx, {
			itemIds,
			companyIds: [...options.companyIds]
		});
		const priced = new Set(existing.map((row) => `${row.companyId}:${row.itemId}`));
		const rows = SEED_PRICES.flatMap((seed) => {
			const item = options.items.get(seed.code);
			if (!item) throw new Error(`Item seed ${seed.code} tidak ada`);
			return options.companyIds.map((companyId, index) => ({
				companyId,
				itemId: item.itemId,
				unitPrice: seed.prices[index] ?? seed.prices[0],
				createdBy: options.actorUserId
			}));
		}).filter((row) => !priced.has(`${row.companyId}:${row.itemId}`));
		await repository.insertPrices(tx, rows);
		await recordAudits(
			tx,
			rows.map((row) => ({
				actorUserId: null,
				actorRole: null,
				action: AUDIT_ACTION.ITEM_PRICE_SET,
				entityType: AUDIT_ENTITY.ITEM,
				entityId: String(row.itemId),
				companyId: row.companyId,
				after: { unitPrice: row.unitPrice },
				reason: SEED_REASON
			}))
		);
		return { created: rows.length };
	});
}
