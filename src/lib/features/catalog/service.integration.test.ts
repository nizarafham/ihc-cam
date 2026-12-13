import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { buildGrants } from '#lib/features/account/grants.ts';
import { resolveBatch } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE, NO_BATCH } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	companyItemPrices,
	inventoryItems,
	itemPhotos,
	itemUnits
} from '#lib/server/db/schema/index.ts';
import {
	insertTestClinic,
	insertTestItem,
	insertTestUnit,
	insertTestUser,
	TEST_LIST
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { ITEM_TYPE, MAX_PHOTO_BYTES, PHOTO_CONTENT_TYPE, type ItemType } from './constants.ts';
import type { ItemInput } from './schema.ts';
import { getItemPhoto, setItemPhoto } from './photo.server.ts';
import { findCompanyPrices, listItemPricePage, setItemPrice } from './price.server.ts';
import {
	addItemUnit,
	createItem,
	getItem,
	listItems,
	setItemActive,
	updateItem
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };

async function pharmacist(tx: Tx): Promise<Actor> {
	const userId = await insertTestUser(tx);
	return { userId, grants: buildGrants([{ role: ROLE.CAM_PHARMACIST, companyId: null }]) };
}

async function inputOf(itemId: number): Promise<ItemInput> {
	const { item } = await getItem(itemId);
	return {
		itemType: item.itemType as ItemType,
		code: item.code,
		name: item.name,
		genericName: '',
		dosageForm: '',
		strength: '',
		category: '',
		baseUnitId: item.baseUnitId,
		requiresBatch: item.requiresBatch
	};
}

describe('updateItem', () => {
	it('mengunci satuan dasar dan wajib batch setelah item punya transaksi (D-47, D-48)', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			const [warehouseId, batchId] = await Promise.all([
				requireWarehouseId(tx),
				resolveBatch(tx, {
					item: { id: itemId, requiresBatch: false },
					batchNumber: NO_BATCH,
					expiresOn: null
				})
			]);
			await postLedger(tx, [
				{
					locationId: warehouseId,
					itemId,
					batchId,
					qtyDelta: 10,
					txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
					referenceType: null,
					referenceId: null,
					reason: 'stok awal',
					actorUserId: actor.userId
				}
			]);
			const input = await inputOf(itemId);

			await expect(
				updateItem(actor, itemId, { ...input, requiresBatch: true }, context)
			).rejects.toBeInstanceOf(ValidationError);
			await updateItem(actor, itemId, { ...input, name: 'Nama Baru' }, context);

			const { item, hasTransactions } = await getItem(itemId);
			expect({ name: item.name, requiresBatch: item.requiresBatch, hasTransactions }).toEqual({
				name: 'Nama Baru',
				requiresBatch: false,
				hasTransactions: true
			});
		});
	});

	it('menonaktifkan konversi lama saat satuan dasar diganti sebelum ada transaksi', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx, { conversions: [10] });
			const newBaseUnitId = await insertTestUnit(tx);
			const input = await inputOf(itemId);

			await updateItem(actor, itemId, { ...input, baseUnitId: newBaseUnitId }, context);

			const { itemUnits } = await getItem(itemId);
			expect(
				itemUnits
					.filter((row) => row.isActive)
					.map((row) => ({ unitId: row.unitId, factor: row.factor }))
			).toEqual([{ unitId: newBaseUnitId, factor: 1 }]);
		});
	});
});

describe('kolom pelaku (D-77)', () => {
	it('mencatat pembuat item dan pengubah terakhirnya', async () => {
		await withRollback(async (tx) => {
			const [creator, editor] = await Promise.all([pharmacist(tx), pharmacist(tx)]);
			const baseUnitId = await insertTestUnit(tx);
			const itemId = await createItem(
				creator,
				{
					itemType: ITEM_TYPE.BHP,
					code: `PLK-${crypto.randomUUID().slice(0, 8)}`,
					name: 'Kasa Uji',
					genericName: '',
					dosageForm: '',
					strength: '',
					category: '',
					baseUnitId,
					requiresBatch: false
				},
				context
			);
			const selectItem = () =>
				tx
					.select({
						createdBy: inventoryItems.createdBy,
						updatedBy: inventoryItems.updatedBy,
						updatedAt: inventoryItems.updatedAt
					})
					.from(inventoryItems)
					.where(eq(inventoryItems.id, itemId));

			expect(await selectItem()).toEqual([
				{ createdBy: creator.userId, updatedBy: null, updatedAt: null }
			]);
			const [baseUnit] = await tx
				.select({ createdBy: itemUnits.createdBy })
				.from(itemUnits)
				.where(eq(itemUnits.itemId, itemId));
			expect(baseUnit?.createdBy).toBe(creator.userId);

			await updateItem(editor, itemId, { ...(await inputOf(itemId)), name: 'Kasa Baru' }, context);
			const [edited] = await selectItem();
			expect(edited?.createdBy).toBe(creator.userId);
			expect(edited?.updatedBy).toBe(editor.userId);
			expect(edited?.updatedAt).toBeInstanceOf(Date);

			await setItemActive(creator, itemId, false, context);
			expect((await selectItem())[0]?.updatedBy).toBe(creator.userId);
		});
	});

	it('mengganti satuan dasar hanya mengubah pengubah satuan yang masih aktif', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId, baseItemUnitId, conversionItemUnitIds } = await insertTestItem(tx, {
				conversions: [10]
			});
			const [inactiveId] = conversionItemUnitIds;
			if (!inactiveId) throw new Error('Konversi uji tidak ada');
			await tx.update(itemUnits).set({ isActive: false }).where(eq(itemUnits.id, inactiveId));

			const input = await inputOf(itemId);
			await updateItem(actor, itemId, { ...input, baseUnitId: await insertTestUnit(tx) }, context);

			const rows = await tx
				.select({ id: itemUnits.id, updatedBy: itemUnits.updatedBy })
				.from(itemUnits)
				.where(eq(itemUnits.itemId, itemId));
			const byId = new Map(rows.map((row) => [row.id, row.updatedBy]));
			expect(byId.get(inactiveId)).toBeNull();
			expect(byId.get(baseItemUnitId)).toBe(actor.userId);
		});
	});
});

describe('foto item (D-78)', () => {
	const jpeg = (size: number) => {
		const bytes = new Uint8Array(size);
		bytes.set([0xff, 0xd8, 0xff, 0xe0]);
		return new Blob([bytes]);
	};

	it('menyimpan foto, lalu foto baru menggantikannya dengan pelaku tercatat', async () => {
		await withRollback(async (tx) => {
			const [creator, editor] = await Promise.all([pharmacist(tx), pharmacist(tx)]);
			const { itemId } = await insertTestItem(tx);
			expect((await getItem(itemId)).photoVersion).toBeNull();

			await setItemPhoto(creator, itemId, jpeg(1000), context);
			await setItemPhoto(editor, itemId, jpeg(2000), context);

			const rows = await tx
				.select({
					sizeBytes: itemPhotos.sizeBytes,
					createdBy: itemPhotos.createdBy,
					updatedBy: itemPhotos.updatedBy
				})
				.from(itemPhotos)
				.where(eq(itemPhotos.itemId, itemId));
			expect(rows).toEqual([
				{ sizeBytes: 2000, createdBy: creator.userId, updatedBy: editor.userId }
			]);
			const photo = await getItemPhoto(itemId);
			expect(photo.contentType).toBe(PHOTO_CONTENT_TYPE.JPEG);
			expect(photo.content).toHaveLength(2000);
			expect(typeof (await getItem(itemId)).photoVersion).toBe('number');
		});
	});

	it('menolak file yang bukan foto dan foto di atas 200 KB', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			const pdf = new Blob([new TextEncoder().encode('%PDF-1.7 bukan foto')]);

			await expect(setItemPhoto(actor, itemId, pdf, context)).rejects.toThrow(ValidationError);
			await expect(setItemPhoto(actor, itemId, jpeg(MAX_PHOTO_BYTES + 1), context)).rejects.toThrow(
				ValidationError
			);
			await expect(getItemPhoto(itemId)).rejects.toThrow(NotFoundError);
		});
	});
});

describe('addItemUnit', () => {
	it('menolak satuan yang sudah aktif untuk item yang sama (D-47)', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			const boxId = await insertTestUnit(tx);

			await addItemUnit(actor, itemId, { unitId: boxId, factor: 100 }, context);

			await expect(
				addItemUnit(actor, itemId, { unitId: boxId, factor: 50 }, context)
			).rejects.toBeInstanceOf(ValidationError);
		});
	});
});

describe('listItems', () => {
	it('memakai jumlah query yang sama untuk 1 dan 50 item', async () => {
		await withRollback(async (tx) => {
			const query = { search: 'T-', itemType: null, paging: TEST_LIST.paging };
			await insertTestItem(tx);
			const single = await countQueries(() => listItems(query));
			await Promise.all(Array.from({ length: 49 }, () => insertTestItem(tx)));
			const many = await countQueries(() => listItems(query));

			expect((await listItems(query)).total).toBeGreaterThanOrEqual(50);
			expect(many).toBe(single);
		});
	});
});

describe('harga per perusahaan (D-72)', () => {
	it('harga baru tidak menimpa yang lama, dan tiap perusahaan punya harganya sendiri', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			await Promise.all([insertTestClinic(tx, 'CMP-HRG-A'), insertTestClinic(tx, 'CMP-HRG-B')]);
			const set = (companyId: string, unitPrice: number) =>
				setItemPrice(actor, itemId, { companyId, unitPrice }, context);

			await set('CMP-HRG-A', 5000);
			await set('CMP-HRG-B', 8000);
			await set('CMP-HRG-A', 5500.5);
			await set('CMP-HRG-A', 5500.5);

			const { prices } = await listItemPricePage(actor, itemId, {
				search: 'CMP-HRG',
				paging: TEST_LIST.paging
			});
			expect(
				prices.map(({ companyId, unitPriceCents }) => ({ companyId, unitPriceCents }))
			).toEqual([
				{ companyId: 'CMP-HRG-A', unitPriceCents: 550_050 },
				{ companyId: 'CMP-HRG-B', unitPriceCents: 800_000 }
			]);
			expect(await findCompanyPrices(tx, 'CMP-HRG-A', [itemId])).toEqual(
				new Map([[itemId, '5500.50']])
			);
			const history = await tx
				.select({ unitPrice: companyItemPrices.unitPrice })
				.from(companyItemPrices)
				.where(eq(companyItemPrices.itemId, itemId));
			expect(history).toHaveLength(3);
			await expect(set('CMP-TIDAK-ADA', 1000)).rejects.toThrow(NotFoundError);
		});
	});

	it('daftar harga dicari lewat nama perusahaan dan dibagi per halaman', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			await Promise.all(
				['CMP-CARI-1', 'CMP-CARI-2', 'CMP-CARI-3'].map((id) => insertTestClinic(tx, id))
			);
			const pageOf = (page: number) =>
				listItemPricePage(actor, itemId, {
					search: 'cmp-cari',
					paging: { ...TEST_LIST.paging, page, pageSize: 2 }
				});

			const [first, second] = [await pageOf(1), await pageOf(2)];
			expect(first.total).toBe(3);
			expect(first.prices.map((price) => price.companyId)).toEqual(['CMP-CARI-1', 'CMP-CARI-2']);
			expect(second.prices.map((price) => price.companyId)).toEqual(['CMP-CARI-3']);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 perusahaan', async () => {
		await withRollback(async (tx) => {
			const actor = await pharmacist(tx);
			const { itemId } = await insertTestItem(tx);
			const query = { search: 'CMP-QRY', paging: TEST_LIST.paging };
			await insertTestClinic(tx, 'CMP-QRY-0');
			const single = await countQueries(() => listItemPricePage(actor, itemId, query));
			await Promise.all(
				Array.from({ length: 49 }, (_, index) => insertTestClinic(tx, `CMP-QRY-${index + 1}`))
			);
			const many = await countQueries(() => listItemPricePage(actor, itemId, query));

			expect(many).toBe(single);
			expect((await listItemPricePage(actor, itemId, query)).prices).toHaveLength(50);
		});
	});
});
