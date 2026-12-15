import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { resolveBatch } from '#lib/features/inventory/batch.server.ts';
import { LEDGER_TXN_TYPE } from '#lib/features/inventory/constants.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import { requireWarehouseId } from '#lib/features/inventory/location.server.ts';
import { REVIEW_DECISION } from '#lib/features/stock-request/constants.ts';
import {
	createRequest,
	getRequest,
	receiveRequest,
	reviewRequest,
	shipRequest
} from '#lib/features/stock-request/service.server.ts';
import { getReturn, receiveReturn, sendReturn } from '#lib/features/stock-return/service.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import {
	companyItemPrices,
	notifications,
	user,
	userRoles,
	userRoleScopes
} from '#lib/server/db/schema/index.ts';
import {
	insertTestActor,
	insertTestClinic,
	insertTestItem,
	TEST_LIST
} from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { NotFoundError } from '#lib/server/errors.ts';
import { NOTIFICATION_KIND, type NotificationKind } from './constants.ts';
import {
	getNotificationSummary,
	listNotifications,
	markAllRead,
	openNotification
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };

// Penerima dicari dari tabel role, jadi akses dummy-nya juga harus ada di tabel.
async function storedActor(tx: Tx, role: Role, companyId: string | null = null): Promise<Actor> {
	const actor = await insertTestActor(tx, role, companyId);
	const [row] = await tx.insert(userRoles).values({ userId: actor.userId, role }).$returningId();
	if (!row) throw new Error('Role tidak terbentuk');
	if (companyId) await tx.insert(userRoleScopes).values({ userRoleId: row.id, companyId });
	return actor;
}

// Gudang dan klinik masing-masing punya 50 unit satu batch.
async function setup(tx: Tx, companyId: string) {
	const otherCompanyId = `${companyId}-LAIN`;
	const [pharmacist, otherPharmacist, nurse, coworker, otherNurse, pic] = await Promise.all([
		storedActor(tx, ROLE.CAM_PHARMACIST),
		storedActor(tx, ROLE.CAM_PHARMACIST),
		storedActor(tx, ROLE.CLINIC_STAFF, companyId),
		storedActor(tx, ROLE.CLINIC_STAFF, companyId),
		storedActor(tx, ROLE.CLINIC_STAFF, otherCompanyId),
		storedActor(tx, ROLE.PIC, companyId)
	]);
	const clinic = await insertTestClinic(tx, companyId);
	await insertTestClinic(tx, otherCompanyId);
	const item = await insertTestItem(tx, { requiresBatch: true });
	const batchId = await resolveBatch(tx, {
		item: { id: item.itemId, requiresBatch: true },
		batchNumber: 'N-01',
		expiresOn: '2030-01-31'
	});
	const warehouseId = await requireWarehouseId(tx);
	await postLedger(
		tx,
		[warehouseId, clinic.locationId].map((locationId) => ({
			locationId,
			itemId: item.itemId,
			batchId,
			qtyDelta: 50,
			txnType: LEDGER_TXN_TYPE.OPENING_BALANCE,
			referenceType: null,
			referenceId: null,
			reason: 'stok awal test',
			actorUserId: pharmacist.userId
		}))
	);
	await tx.insert(companyItemPrices).values({
		companyId,
		itemId: item.itemId,
		unitPrice: '1500.00',
		createdBy: pharmacist.userId
	});
	return {
		pharmacist,
		otherPharmacist,
		nurse,
		coworker,
		otherNurse,
		pic,
		clinic,
		item,
		batchId
	};
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function submit(s: Setup) {
	const { id } = await createRequest(
		s.nurse,
		{
			locationId: s.clinic.locationId,
			note: '',
			lines: [{ itemId: s.item.itemId, itemUnitId: s.item.baseItemUnitId, qty: 10 }]
		},
		context
	);
	const { request, items } = await getRequest(s.nurse, id);
	const [item] = items;
	if (!item) throw new Error('Item permintaan tidak ada');
	return { id, number: request.number, requestItemId: item.id };
}

async function approve(s: Setup, request: { id: number; requestItemId: number }) {
	await reviewRequest(
		s.pharmacist,
		request.id,
		{
			decision: REVIEW_DECISION.APPROVE,
			reason: '',
			items: [{ requestItemId: request.requestItemId, qtyApprovedBase: 10 }]
		},
		context
	);
}

async function ship(s: Setup, request: { id: number; requestItemId: number }) {
	await shipRequest(
		s.pharmacist,
		request.id,
		{
			reason: '',
			lines: [{ requestItemId: request.requestItemId, batchId: s.batchId, qty: 10 }]
		},
		context
	);
}

async function kindsOf(tx: Tx, actor: Actor) {
	const rows = await tx
		.select({ kind: notifications.kind })
		.from(notifications)
		.where(eq(notifications.userId, actor.userId))
		.orderBy(notifications.id);
	return rows.map((row) => row.kind);
}

async function insertFor(tx: Tx, actor: Actor, total: number, kind: NotificationKind) {
	await tx.insert(notifications).values(
		Array.from({ length: total }, (_, index) => ({
			userId: actor.userId,
			kind,
			title: 'Judul',
			body: `Isi ${index}`,
			href: `/stok/permintaan/PS-${index}`,
			createdBy: actor.userId
		}))
	);
}

describe('penerima notifikasi permintaan stok (D-83)', () => {
	it('setiap langkah memberi tahu pihak berikutnya, bukan pelakunya dan bukan IHC lain', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-NT-ALUR');
			const request = await submit(s);
			await approve(s, request);
			await ship(s, request);
			const { items } = await getRequest(s.coworker, request.id);
			await receiveRequest(
				s.coworker,
				request.id,
				{
					lines: (items[0]?.shipments ?? []).map((shipment) => ({
						shipmentId: shipment.id,
						qtyReceivedBase: 9
					}))
				},
				context
			);

			const { REQUEST_SUBMITTED, REQUEST_APPROVED, REQUEST_SHIPPED, REQUEST_RECEIVED } =
				NOTIFICATION_KIND;
			expect(await kindsOf(tx, s.pharmacist)).toEqual([REQUEST_SUBMITTED, REQUEST_RECEIVED]);
			expect(await kindsOf(tx, s.otherPharmacist)).toEqual([REQUEST_SUBMITTED]);
			expect(await kindsOf(tx, s.nurse)).toEqual([REQUEST_APPROVED, REQUEST_SHIPPED]);
			expect(await kindsOf(tx, s.coworker)).toEqual([REQUEST_SHIPPED]);
			expect(await kindsOf(tx, s.otherNurse)).toEqual([]);
			expect(await kindsOf(tx, s.pic)).toEqual([]);

			const { notifications: own } = await listNotifications(s.pharmacist.userId, TEST_LIST.paging);
			expect(own[0]?.body).toBe(`IHC TEST-NT-ALUR · ${request.number} · ada selisih jumlah`);
		});
	});

	it('penolakan memberi tahu pengaju tanpa menyalin alasannya', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-NT-TOLAK');
			const request = await submit(s);
			await reviewRequest(
				s.pharmacist,
				request.id,
				{ decision: REVIEW_DECISION.REJECT, reason: 'Alasan rahasia', items: [] },
				context
			);

			const { notifications: own } = await listNotifications(s.nurse.userId, TEST_LIST.paging);
			expect(own.map((item) => item.title)).toEqual(['Permintaan stok ditolak']);
			expect(own[0]?.body).not.toContain('Alasan rahasia');
		});
	});

	it('akun dan role yang nonaktif tidak diberi tahu', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-NT-NONAKTIF');
			await tx.update(user).set({ isActive: false }).where(eq(user.id, s.pharmacist.userId));
			await tx
				.update(userRoles)
				.set({ isActive: false })
				.where(eq(userRoles.userId, s.otherPharmacist.userId));
			await submit(s);

			expect(await kindsOf(tx, s.pharmacist)).toEqual([]);
			expect(await kindsOf(tx, s.otherPharmacist)).toEqual([]);
		});
	});
});

describe('penerima notifikasi retur stok (D-83)', () => {
	it('kirim memberi tahu Farmasi CAM, terima memberi tahu pengirim', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-NT-RETUR');
			const { id } = await sendReturn(
				s.nurse,
				{
					locationId: s.clinic.locationId,
					reason: 'Kelebihan stok',
					lines: [{ itemId: s.item.itemId, batchId: s.batchId, qty: 5 }]
				},
				context
			);
			const { lines } = await getReturn(s.pharmacist, id);
			await receiveReturn(
				s.pharmacist,
				id,
				{ lines: lines.map((line) => ({ lineId: line.id, qtyReceivedBase: 5 })) },
				context
			);

			expect(await kindsOf(tx, s.pharmacist)).toEqual([NOTIFICATION_KIND.RETURN_SENT]);
			expect(await kindsOf(tx, s.nurse)).toEqual([NOTIFICATION_KIND.RETURN_RECEIVED]);
			expect(await kindsOf(tx, s.coworker)).toEqual([]);
		});
	});
});

describe('angka lonceng dan menu (D-83)', () => {
	const totalOf = async (actor: Actor, kind: string) => {
		const { waiting } = await getNotificationSummary(actor);
		return waiting.find((work) => work.kind === kind)?.total ?? 0;
	};

	it('kiriman dihitung di menu klinik tujuan sampai diterima, bukan sebagai belum dibaca', async () => {
		await withRollback(async (tx) => {
			const s = await setup(tx, 'TEST-NT-ANGKA');
			const pharmacyTotals = async () => [
				await totalOf(s.pharmacist, 'REQUEST_TO_REVIEW'),
				await totalOf(s.pharmacist, 'REQUEST_TO_SHIP')
			];
			const request = await submit(s);
			expect(await pharmacyTotals()).toEqual([1, 0]);
			await approve(s, request);
			expect(await pharmacyTotals()).toEqual([0, 1]);
			await ship(s, request);
			expect(await pharmacyTotals()).toEqual([0, 0]);

			// nurse: pemberitahuan "disetujui" belum dibaca, sedangkan kirimannya dihitung di menu.
			expect(await getNotificationSummary(s.nurse)).toEqual({
				unread: 1,
				waiting: [{ kind: 'SHIPMENT_TO_RECEIVE', total: 1 }]
			});
			expect(await getNotificationSummary(s.otherNurse)).toEqual({ unread: 0, waiting: [] });
			expect(await getNotificationSummary(s.pic)).toEqual({ unread: 0, waiting: [] });

			// Diproses rekan kerja, jadi angkanya hilang juga untuk nurse.
			const { items } = await getRequest(s.coworker, request.id);
			await receiveRequest(
				s.coworker,
				request.id,
				{
					lines: (items[0]?.shipments ?? []).map((shipment) => ({
						shipmentId: shipment.id,
						qtyReceivedBase: shipment.qtyShippedBase
					}))
				},
				context
			);
			expect((await getNotificationSummary(s.nurse)).waiting).toEqual([]);
		});
	});
});

describe('membaca notifikasi (D-83)', () => {
	it('membuka menandai dibaca; milik orang lain dijawab 404 dan tidak berubah (ERR-17)', async () => {
		await withRollback(async (tx) => {
			const [owner, stranger] = await Promise.all([
				insertTestActor(tx, ROLE.CLINIC_STAFF, 'TEST-NT-BUKA'),
				insertTestActor(tx, ROLE.CLINIC_STAFF, 'TEST-NT-BUKA')
			]);
			await insertFor(tx, owner, 2, NOTIFICATION_KIND.REQUEST_REJECTED);
			const { notifications: own } = await listNotifications(owner.userId, TEST_LIST.paging);
			const [latest] = own;
			if (!latest) throw new Error('Notifikasi tidak ada');

			await expect(openNotification(stranger.userId, latest.id)).rejects.toBeInstanceOf(
				NotFoundError
			);
			expect((await listNotifications(owner.userId, TEST_LIST.paging)).unread).toBe(2);

			expect(await openNotification(owner.userId, latest.id)).toBe('/stok/permintaan/PS-1');
			const after = await listNotifications(owner.userId, TEST_LIST.paging);
			expect(after.unread).toBe(1);
			expect(after.notifications.map((item) => item.readAt !== null)).toEqual([true, false]);
		});
	});

	it('tandai semua dibaca hanya mengenai milik sendiri', async () => {
		await withRollback(async (tx) => {
			const [owner, stranger] = await Promise.all([
				insertTestActor(tx, ROLE.CLINIC_STAFF, 'TEST-NT-SEMUA'),
				insertTestActor(tx, ROLE.CLINIC_STAFF, 'TEST-NT-SEMUA')
			]);
			await insertFor(tx, owner, 3, NOTIFICATION_KIND.REQUEST_REJECTED);
			await insertFor(tx, stranger, 2, NOTIFICATION_KIND.REQUEST_REJECTED);

			await markAllRead(owner.userId);
			expect((await listNotifications(owner.userId, TEST_LIST.paging)).unread).toBe(0);
			expect((await listNotifications(stranger.userId, TEST_LIST.paging)).unread).toBe(2);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 notifikasi', async () => {
		await withRollback(async (tx) => {
			const owner = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'TEST-NT-QUERY');
			await insertFor(tx, owner, 1, NOTIFICATION_KIND.REQUEST_REJECTED);
			const one = await countQueries(() => listNotifications(owner.userId, TEST_LIST.paging));
			await insertFor(tx, owner, 49, NOTIFICATION_KIND.REQUEST_REJECTED);
			const { notifications: rows } = await listNotifications(owner.userId, TEST_LIST.paging);
			expect(rows).toHaveLength(50);
			expect(await countQueries(() => listNotifications(owner.userId, TEST_LIST.paging))).toBe(one);
		});
	});
});
