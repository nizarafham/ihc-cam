// Pemasok dan satu penerimaan dummy ke gudang CAM untuk `pnpm db:seed`. Hanya dipanggil dari scripts/seed.ts.
import { SEED_REASON } from '#lib/features/account/seed.server.ts';
import type { SeededItems } from '#lib/features/catalog/seed.server.ts';
import { recordAudit } from '#lib/server/audit.ts';
import type { Db, Tx } from '#lib/server/db/create-db.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { recordReceipt } from './receipt.server.ts';
import * as repository from './repository.server.ts';
import type { ReceiptInput } from './schema.ts';

const SEED_SUPPLIER = {
	name: 'PT PEMASOK CONTOH',
	phone: '021-0000000',
	address: 'Jl. Contoh No. 1, Jakarta'
};

const SEED_RECEIVED_ON = '2026-12-01';

const SEED_RECEIPT_LINES = [
	{ code: 'OBT-001', unit: 'box', qty: 5, expiresOn: '2028-06-30' },
	{ code: 'OBT-002', unit: 'box', qty: 3, expiresOn: '2027-12-31' },
	{ code: 'BHP-001', unit: 'box', qty: 2, expiresOn: '' },
	{ code: 'BHP-002', unit: 'box', qty: 4, expiresOn: '' },
	{ code: 'BHP-003', unit: 'box', qty: 2, expiresOn: '2028-01-31' }
];

// Pemasok contoh yang sudah punya penerimaan tidak dicatat ulang, supaya stok tidak berlipat saat seed diulang.
export async function seedPurchasing(
	db: Db,
	options: { actorUserId: string; items: SeededItems }
): Promise<{ created: number }> {
	return db.transaction(async (tx) => {
		const supplier = await ensureSupplier(tx);
		if (await repository.hasReceiptFromSupplier(tx, supplier.id)) {
			return { created: supplier.created };
		}
		await recordReceipt(tx, options.actorUserId, {
			receivedOn: SEED_RECEIVED_ON,
			supplierId: supplier.id,
			note: '',
			lines: SEED_RECEIPT_LINES.map((line) => toReceiptLine(line, options.items))
		});
		return { created: supplier.created + 1 };
	});
}

async function ensureSupplier(tx: Tx) {
	const suppliers = await repository.listSuppliers(tx, { activeOnly: false });
	const existing = suppliers.find((supplier) => supplier.name === SEED_SUPPLIER.name);
	if (existing) return { id: existing.id, created: 0 };
	const supplierId = await repository.insertSupplier(tx, SEED_SUPPLIER, null);
	await recordAudit(tx, {
		actorUserId: null,
		actorRole: null,
		action: AUDIT_ACTION.SUPPLIER_CREATED,
		entityType: AUDIT_ENTITY.SUPPLIER,
		entityId: String(supplierId),
		after: SEED_SUPPLIER,
		reason: SEED_REASON
	});
	return { id: supplierId, created: 1 };
}

function toReceiptLine(
	line: (typeof SEED_RECEIPT_LINES)[number],
	items: SeededItems
): ReceiptInput['lines'][number] {
	const item = items.get(line.code);
	const itemUnitId = item?.itemUnitIds.get(line.unit);
	if (!item || !itemUnitId) throw new Error(`Item seed ${line.code} (${line.unit}) tidak ada`);
	return {
		itemId: item.itemId,
		itemUnitId,
		qty: line.qty,
		expiresOn: line.expiresOn
	};
}
