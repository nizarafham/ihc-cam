import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { grantCoversCompany, grantsForRoles } from '#lib/features/account/grants.ts';
import { listActiveUserIds } from '#lib/features/account/service.server.ts';
import { resolveUnitLines } from '#lib/features/catalog/lookup.server.ts';
import { findCompanyPrices } from '#lib/features/catalog/price.server.ts';
import {
	LEDGER_TXN_TYPE,
	LOCATION_KIND,
	REFERENCE_TYPE
} from '#lib/features/inventory/constants.ts';
import { allocateFefo, isExpired, type Allocation } from '#lib/features/inventory/fefo.ts';
import { postLedger } from '#lib/features/inventory/ledger.server.ts';
import {
	findAccessibleLocation,
	locationCode,
	requireWarehouseId
} from '#lib/features/inventory/location.server.ts';
import { listLocations } from '#lib/features/inventory/service.server.ts';
import { listBatchesByIds, listBatchStock } from '#lib/features/inventory/stock.server.ts';
import {
	requestApproved,
	requestReceived,
	requestRejected,
	requestShipped,
	requestSubmitted
} from '#lib/features/notification/messages.ts';
import { notify } from '#lib/features/notification/notify.server.ts';
import { todayInJakarta } from '#lib/dates.ts';
import { toCents } from '#lib/money.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import {
	DOCUMENT_PREFIX,
	nextDocumentNumber,
	type CreatedDocument
} from '#lib/server/document-number.ts';
import {
	ConflictError,
	NotFoundError,
	OutOfScopeError,
	ValidationError
} from '#lib/server/errors.ts';
import {
	AUDIT_ACTION,
	AUDIT_ENTITY,
	canTransition,
	REQUESTER_ROLES,
	REVIEW_DECISION,
	REVIEWER_ROLES,
	SHIPPED_STATUSES,
	STOCK_REQUEST_STATUS,
	type StockRequestStatus
} from './constants.ts';
import { reviewNeedsReason, shipmentNeedsReason } from './reasons.ts';
import * as repository from './repository.server.ts';
import type { RequestVisibility, TransitionValues } from './repository.server.ts';
import type { ReceiveInput, ReviewInput, ShipInput, StockRequestInput } from './schema.ts';

type RequestRow = NonNullable<Awaited<ReturnType<typeof repository.findRequestById>>>;

const hasAnyRole = (actor: Actor, roles: readonly Role[]) =>
	actor.grants.some((grant) => roles.includes(grant.role));

// Perawat atau Dokter yang scope-nya mencakup perusahaan klinik itu.
const isClinicMember = (actor: Actor, companyId: string) =>
	grantsForRoles(actor.grants, REQUESTER_ROLES).some((grant) =>
		grantCoversCompany(grant, companyId)
	);

// Farmasi CAM melihat semua; Purchasing melihat yang sudah dikirim (D-50);
// Perawat dan Dokter melihat permintaan klinik dalam scope-nya.
async function visibilityOf(actor: Actor): Promise<RequestVisibility> {
	if (hasAnyRole(actor, REVIEWER_ROLES)) return { all: true };
	const clinicGrants = grantsForRoles(actor.grants, REQUESTER_ROLES);
	const locations =
		clinicGrants.length > 0 ? await listLocations({ ...actor, grants: clinicGrants }) : [];
	return {
		all: false,
		locationIds: locations.map((location) => location.id),
		statuses: hasAnyRole(actor, [ROLE.PURCHASING]) ? SHIPPED_STATUSES : []
	};
}

function canView(visibility: RequestVisibility, request: RequestRow): boolean {
	if (visibility.all) return true;
	return (
		visibility.locationIds.includes(request.locationId) ||
		visibility.statuses.includes(request.status as StockRequestStatus)
	);
}

const outOfScope = (actor: Actor, request: RequestRow) =>
	new OutOfScopeError(actor, {
		entityType: AUDIT_ENTITY.STOCK_REQUEST,
		entityId: request.id,
		companyId: request.companyId
	});

// Klinik di luar scope dijawab 404, sama seperti permintaan yang tidak ada (ERR-17).
async function requireVisibleRequest(actor: Actor, requestId: number): Promise<RequestRow> {
	const [request, visibility] = await Promise.all([
		repository.findRequestById(db, requestId),
		visibilityOf(actor)
	]);
	if (!request) throw new NotFoundError();
	if (!canView(visibility, request)) throw outOfScope(actor, request);
	return request;
}

// Status hanya berubah lewat sini: cek peta transisi, lalu UPDATE bersyarat status lama.
async function transition(
	tx: Tx,
	request: RequestRow,
	to: StockRequestStatus,
	values: TransitionValues
) {
	const from = request.status as StockRequestStatus;
	const changed = canTransition(from, to)
		? await repository.updateStatusIf(tx, request.id, from, to, values)
		: 0;
	if (changed === 0) throw new ConflictError(STATUS_CHANGED_MESSAGE);
}

const STATUS_CHANGED_MESSAGE = 'Status permintaan sudah berubah. Muat ulang halaman.';

// Cek awal supaya aksi pada status yang salah dijawab konflik, bukan pesan validasi.
// Penjaga atomiknya tetap UPDATE bersyarat di transition().
async function loadRequest(
	tx: Tx,
	requestId: number,
	expected: StockRequestStatus
): Promise<RequestRow> {
	const request = await repository.findRequestById(tx, requestId);
	if (!request) throw new NotFoundError();
	if (request.status !== expected) throw new ConflictError(STATUS_CHANGED_MESSAGE);
	return request;
}

function audit(
	tx: Tx,
	actor: Actor,
	context: RequestContext,
	request: { id: number; companyId: string },
	action: string,
	after: Record<string, unknown>
) {
	return recordAudit(tx, {
		...auditActor(actor, context),
		action,
		entityType: AUDIT_ENTITY.STOCK_REQUEST,
		entityId: String(request.id),
		companyId: request.companyId,
		after
	});
}

// ---- Baca

export type RequestListQuery = ListQuery & {
	status: StockRequestStatus | null;
	search: string;
	companyId: string | null;
};

export async function listRequests(
	actor: Actor,
	{ status, search, companyId, range, paging }: RequestListQuery
) {
	const filter = { visibility: await visibilityOf(actor), status, search, companyId, range };
	const [requests, total] = await Promise.all([
		repository.listRequests(db, { ...filter, ...listWindow(paging) }),
		repository.countRequests(db, filter)
	]);
	return { requests, total };
}

// Menunggu Farmasi CAM: perlu ditinjau, dan perlu dikirim (D-83).
export async function countRequestsToProcess() {
	const [toReview, toShip] = await Promise.all([
		repository.countByStatus(db, { status: STOCK_REQUEST_STATUS.SUBMITTED, locationIds: null }),
		repository.countByStatus(db, { status: STOCK_REQUEST_STATUS.APPROVED, locationIds: null })
	]);
	return { toReview, toShip };
}

// Menunggu klinik dalam scope actor mengonfirmasi barang sampai (D-83).
export async function countShipmentsToReceive(actor: Actor): Promise<number> {
	const locations = await listRequestLocations(actor);
	if (locations.length === 0) return 0;
	return repository.countByStatus(db, {
		status: STOCK_REQUEST_STATUS.SHIPPED,
		locationIds: locations.map((location) => location.id)
	});
}

// Nomor di URL diubah ke id. Hak lihat tetap dicek getRequest.
export async function findRequestId(number: string): Promise<number> {
	const id = await repository.findRequestIdByNumber(db, number);
	if (!id) throw new NotFoundError();
	return id;
}

export async function getRequest(actor: Actor, requestId: number) {
	const request = await requireVisibleRequest(actor, requestId);
	const [items, shipments] = await Promise.all([
		repository.listRequestItems(db, requestId),
		repository.listShipments(db, requestId)
	]);
	const status = request.status as StockRequestStatus;
	const isReviewer = hasAnyRole(actor, REVIEWER_ROLES);
	// Harga hanya milik perusahaan klinik ini, jadi aman dilihat klinik itu sendiri (D-72).
	const pricedShipments = shipments.map((shipment) => {
		const unitPriceCents = shipment.unitPrice === null ? null : toCents(shipment.unitPrice);
		const valueCents = unitPriceCents === null ? null : unitPriceCents * shipment.qtyShippedBase;
		return { ...shipment, unitPriceCents, valueCents };
	});
	return {
		request,
		items: items.map((item) => ({
			...item,
			shipments: pricedShipments.filter((shipment) => shipment.requestItemId === item.id)
		})),
		permissions: {
			canReview: isReviewer && status === STOCK_REQUEST_STATUS.SUBMITTED,
			canShip: isReviewer && status === STOCK_REQUEST_STATUS.APPROVED,
			canReceive:
				status === STOCK_REQUEST_STATUS.SHIPPED && isClinicMember(actor, request.companyId),
			hasDeliveryNote: SHIPPED_STATUSES.includes(status)
		}
	};
}

// Usulan FEFO per item dari stok gudang saat ini. Batch kedaluwarsa ditampilkan tetapi tidak diusulkan.
export async function getShipmentPlan<
	T extends { id: number; itemId: number; qtyApprovedBase: number | null }
>(items: T[]) {
	const approved = items.filter((item) => (item.qtyApprovedBase ?? 0) > 0);
	const warehouseId = await requireWarehouseId(db);
	const stock = await listBatchStock(
		db,
		warehouseId,
		approved.map((item) => item.itemId)
	);
	const today = todayInJakarta();
	return approved.map((item) => {
		const qtyApprovedBase = item.qtyApprovedBase ?? 0;
		const batches = stock
			.filter((batch) => batch.itemId === item.itemId)
			.map((batch) => ({ ...batch, isExpired: isExpired(batch.expiresOn, today) }));
		const { allocations, shortfall } = allocateFefo(batches, qtyApprovedBase, today);
		return {
			...item,
			requestItemId: item.id,
			qtyApprovedBase,
			batches,
			proposal: allocations,
			shortfall
		};
	});
}

export async function listRequestLocations(actor: Actor) {
	const locations = await listLocations(actor);
	return locations.filter((location) => location.kind === LOCATION_KIND.CLINIC);
}

// ---- Aksi

export async function createRequest(
	actor: Actor,
	input: StockRequestInput,
	context: RequestContext
): Promise<CreatedDocument> {
	return db.transaction(async (tx) => {
		const location = await findAccessibleLocation(tx, actor, input.locationId);
		if (location.kind !== LOCATION_KIND.CLINIC || !location.companyId) {
			throw new ValidationError('Permintaan stok hanya untuk IHC.');
		}
		const lines = await resolveUnitLines(tx, input.lines);
		if (new Set(lines.map((line) => line.item.id)).size !== lines.length) {
			throw new ValidationError('Setiap item cukup muncul sekali dalam satu permintaan.');
		}
		const now = new Date();
		const number = await nextDocumentNumber(
			tx,
			DOCUMENT_PREFIX.STOCK_REQUEST,
			locationCode(location),
			now
		);
		const requestId = await repository.insertRequest(tx, {
			number,
			locationId: location.id,
			status: STOCK_REQUEST_STATUS.SUBMITTED,
			note: input.note || null,
			requestedBy: actor.userId,
			requestedAt: now
		});
		await repository.insertRequestItems(
			tx,
			lines.map((line) => ({
				requestId,
				itemId: line.item.id,
				itemUnitId: line.itemUnit.id,
				unitFactor: line.itemUnit.factor,
				qtyRequested: line.qty,
				qtyRequestedBase: line.qtyBase
			}))
		);
		await audit(
			tx,
			actor,
			context,
			{ id: requestId, companyId: location.companyId },
			AUDIT_ACTION.SUBMITTED,
			{ number, itemCount: lines.length }
		);
		await notify(
			tx,
			actor,
			await listActiveUserIds(tx, { role: ROLE.CAM_PHARMACIST, companyId: null }),
			requestSubmitted({ number, clinicName: location.clinicName ?? location.companyId })
		);
		return { id: requestId, number };
	});
}

export async function reviewRequest(
	actor: Actor,
	requestId: number,
	input: ReviewInput,
	context: RequestContext
) {
	const isApproval = input.decision === REVIEW_DECISION.APPROVE;
	await db.transaction(async (tx) => {
		const [request, items] = await Promise.all([
			loadRequest(tx, requestId, STOCK_REQUEST_STATUS.SUBMITTED),
			repository.listRequestItems(tx, requestId)
		]);
		const approved = new Map(input.items.map((line) => [line.requestItemId, line.qtyApprovedBase]));
		const lines = items.map((item) => ({
			id: item.id,
			qtyRequestedBase: item.qtyRequestedBase,
			qtyApprovedBase: isApproval ? (approved.get(item.id) ?? -1) : 0
		}));
		if (
			lines.some((line) => line.qtyApprovedBase < 0 || line.qtyApprovedBase > line.qtyRequestedBase)
		) {
			throw new ValidationError('Jumlah disetujui harus antara 0 dan jumlah yang diminta.');
		}
		if (isApproval && lines.every((line) => line.qtyApprovedBase === 0)) {
			throw new ValidationError('Semua jumlah disetujui 0. Gunakan Tolak.');
		}
		// AC-INV-11: dicek sebelum status berubah, jadi permintaan tetap SUBMITTED.
		if (reviewNeedsReason(input.decision, lines) && !input.reason) {
			throw new ValidationError(
				'Alasan wajib diisi jika permintaan ditolak atau disetujui sebagian.'
			);
		}

		await transition(
			tx,
			request,
			isApproval ? STOCK_REQUEST_STATUS.APPROVED : STOCK_REQUEST_STATUS.REJECTED,
			{ reviewedBy: actor.userId, reviewedAt: new Date(), reviewReason: input.reason || null }
		);
		if (isApproval) {
			await repository.setApprovedQuantities(
				tx,
				lines.map((line) => ({ id: line.id, qty: line.qtyApprovedBase }))
			);
		}
		await audit(
			tx,
			actor,
			context,
			request,
			isApproval ? AUDIT_ACTION.APPROVED : AUDIT_ACTION.REJECTED,
			{ reason: input.reason || null, approved: isApproval ? lines : undefined }
		);
		await notify(
			tx,
			actor,
			[request.requestedBy],
			isApproval ? requestApproved(request.number) : requestRejected(request.number)
		);
	});
}

type ShipLine = ShipInput['lines'][number] & { itemId: number };

// Baris kirim harus milik permintaan, batch harus milik item dan belum kedaluwarsa,
// dan total per item tidak melebihi jumlah disetujui.
async function validateShipLines(
	tx: Tx,
	items: Awaited<ReturnType<typeof repository.listRequestItems>>,
	input: ShipInput
): Promise<ShipLine[]> {
	const itemById = new Map(items.map((item) => [item.id, item]));
	const lines = input.lines
		.filter((line) => line.qty > 0)
		.map((line) => {
			const item = itemById.get(line.requestItemId);
			if (!item) throw new ValidationError('Baris pengiriman tidak valid.');
			return { ...line, itemId: item.itemId };
		});
	if (lines.length === 0) throw new ValidationError('Isi jumlah yang dikirim.');

	const keys = new Set(lines.map((line) => `${line.requestItemId}:${line.batchId}`));
	if (keys.size !== lines.length) throw new ValidationError('Batch yang sama dipilih dua kali.');

	const batches = new Map(
		(
			await listBatchesByIds(
				tx,
				lines.map((line) => line.batchId)
			)
		).map((batch) => [batch.id, batch])
	);
	const today = todayInJakarta();
	for (const line of lines) {
		const batch = batches.get(line.batchId);
		if (!batch || batch.itemId !== line.itemId) throw new ValidationError('Batch tidak valid.');
		if (isExpired(batch.expiresOn, today)) {
			throw new ValidationError(
				`Batch ${batch.batchNumber} sudah kedaluwarsa dan tidak boleh dikirim.`
			);
		}
	}
	for (const item of items) {
		const total = lines
			.filter((line) => line.requestItemId === item.id)
			.reduce((sum, line) => sum + line.qty, 0);
		if (total > (item.qtyApprovedBase ?? 0)) {
			throw new ValidationError(`Jumlah kirim ${item.itemName} melebihi jumlah disetujui.`);
		}
	}
	return lines;
}

// Setiap item yang dikirim harus sudah punya harga untuk perusahaan klinik tujuan (D-72).
async function requireShipPrices(
	tx: Tx,
	request: RequestRow,
	items: { itemId: number; itemName: string }[],
	lines: { itemId: number }[]
): Promise<Map<number, string>> {
	const shippedIds = new Set(lines.map((line) => line.itemId));
	const prices = await findCompanyPrices(tx, request.companyId, [...shippedIds]);
	const unpriced = items.filter((item) => shippedIds.has(item.itemId) && !prices.has(item.itemId));
	if (unpriced.length > 0) {
		throw new ValidationError(
			`Harga untuk ${request.companyName} belum diatur: ${unpriced.map((item) => item.itemName).join(', ')}. Atur harganya di halaman Obat dan BHP.`
		);
	}
	return prices;
}

function shipPrice(prices: Map<number, string>, itemId: number): string {
	const price = prices.get(itemId);
	if (price === undefined) throw new Error('Harga item hilang setelah dicek');
	return price;
}

export async function shipRequest(
	actor: Actor,
	requestId: number,
	input: ShipInput,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [request, items, warehouseId] = await Promise.all([
			loadRequest(tx, requestId, STOCK_REQUEST_STATUS.APPROVED),
			repository.listRequestItems(tx, requestId),
			requireWarehouseId(tx)
		]);
		const lines = await validateShipLines(tx, items, input);
		const prices = await requireShipPrices(tx, request, items, lines);
		const approvedItems = items.filter((item) => (item.qtyApprovedBase ?? 0) > 0);
		const stock = await listBatchStock(
			tx,
			warehouseId,
			approvedItems.map((item) => item.itemId)
		);
		const today = todayInJakarta();
		const plans = approvedItems.map((item) => {
			const qtyApprovedBase = item.qtyApprovedBase ?? 0;
			const itemStock = stock.filter((batch) => batch.itemId === item.itemId);
			const allocations: Allocation[] = lines
				.filter((line) => line.requestItemId === item.id)
				.map((line) => ({ batchId: line.batchId, qty: line.qty }));
			const { allocations: proposal } = allocateFefo(itemStock, qtyApprovedBase, today);
			return { qtyApprovedBase, proposal, allocations };
		});
		if (shipmentNeedsReason(plans) && !input.reason) {
			throw new ValidationError(
				'Alasan wajib diisi karena pengiriman berbeda dari usulan FEFO atau kurang dari jumlah disetujui.'
			);
		}

		await transition(tx, request, STOCK_REQUEST_STATUS.SHIPPED, {
			shippedBy: actor.userId,
			shippedAt: new Date(),
			shipReason: input.reason || null
		});
		await repository.insertShipments(
			tx,
			lines.map((line) => ({
				requestItemId: line.requestItemId,
				batchId: line.batchId,
				qtyShippedBase: line.qty,
				unitPrice: shipPrice(prices, line.itemId)
			}))
		);
		// Stok gudang yang tidak cukup ditolak postLedger dan seluruh transaksi batal (D-52).
		await postLedger(
			tx,
			lines.map((line) => ({
				locationId: warehouseId,
				itemId: line.itemId,
				batchId: line.batchId,
				qtyDelta: -line.qty,
				txnType: LEDGER_TXN_TYPE.REQUEST_SHIP_OUT,
				referenceType: REFERENCE_TYPE.STOCK_REQUEST,
				referenceId: request.id,
				reason: input.reason || null,
				actorUserId: actor.userId
			}))
		);
		await audit(tx, actor, context, request, AUDIT_ACTION.SHIPPED, {
			reason: input.reason || null,
			shipped: lines.map(({ requestItemId, batchId, qty }) => ({ requestItemId, batchId, qty }))
		});
		// Siapa pun di klinik itu boleh menerima barangnya, bukan hanya pengaju.
		await notify(
			tx,
			actor,
			await listActiveUserIds(tx, { role: ROLE.CLINIC_STAFF, companyId: request.companyId }),
			requestShipped(request.number)
		);
	});
}

export async function receiveRequest(
	actor: Actor,
	requestId: number,
	input: ReceiveInput,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const [request, shipments] = await Promise.all([
			loadRequest(tx, requestId, STOCK_REQUEST_STATUS.SHIPPED),
			repository.listShipments(tx, requestId)
		]);
		if (!isClinicMember(actor, request.companyId)) throw outOfScope(actor, request);

		const received = new Map(input.lines.map((line) => [line.shipmentId, line.qtyReceivedBase]));
		const rows = shipments.map((shipment) => ({
			...shipment,
			qty: received.get(shipment.id) ?? -1
		}));
		if (rows.some((row) => row.qty < 0 || row.qty > row.qtyShippedBase)) {
			throw new ValidationError('Jumlah diterima harus antara 0 dan jumlah yang dikirim.');
		}

		await transition(tx, request, STOCK_REQUEST_STATUS.RECEIVED, {
			receivedBy: actor.userId,
			receivedAt: new Date()
		});
		await repository.setReceivedQuantities(
			tx,
			rows.map((row) => ({ id: row.id, qty: row.qty }))
		);
		// Klinik bertambah sebesar yang diterima; selisihnya tercatat sebagai kurang terima (AC-INV-10).
		await postLedger(
			tx,
			rows.map((row) => ({
				locationId: request.locationId,
				itemId: row.itemId,
				batchId: row.batchId,
				qtyDelta: row.qty,
				txnType: LEDGER_TXN_TYPE.REQUEST_RECEIVE_IN,
				referenceType: REFERENCE_TYPE.STOCK_REQUEST,
				referenceId: request.id,
				reason: null,
				actorUserId: actor.userId
			}))
		);
		const shortfall = rows.reduce((sum, row) => sum + row.qtyShippedBase - row.qty, 0);
		await audit(tx, actor, context, request, AUDIT_ACTION.RECEIVED, { shortfall });
		await notify(tx, actor, [request.shippedBy], requestReceived(request, shortfall));
	});
}
