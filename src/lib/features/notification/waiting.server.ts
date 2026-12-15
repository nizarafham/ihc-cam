// Pekerjaan yang menunggu tindakan, sesuai role dan IHC user (D-83). Hanya jumlah, tanpa data pasien.
import { grantsForRoles } from '#lib/features/account/grants.ts';
import { countClinicWork } from '#lib/features/encounter/dashboard.server.ts';
import { STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import {
	countClinicExpiringStock,
	countClinicLowStock,
	countExpiringStock,
	countLowStock
} from '#lib/features/inventory/service.server.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import {
	countRequestsToProcess,
	countShipmentsToReceive
} from '#lib/features/stock-request/service.server.ts';
import { countReturnsToReceive } from '#lib/features/stock-return/service.server.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { WaitingKind, WaitingWork } from './constants.ts';

// Dihitung di klinik maupun di Farmasi CAM.
const STOCK_KINDS: readonly WaitingKind[] = ['LOW_STOCK', 'EXPIRING_STOCK'];

async function clinicWork(actor: Actor): Promise<WaitingWork[]> {
	const [visits, shipments, lowStock, expiringStock] = await Promise.all([
		countClinicWork(actor),
		countShipmentsToReceive(actor),
		countClinicLowStock(actor),
		countClinicExpiringStock(actor)
	]);
	return [
		{ kind: 'DOCTOR_QUEUE', total: visits.waitingDoctor },
		{ kind: 'FOLLOW_UP_DUE', total: visits.followUpsDue },
		{ kind: 'SHIPMENT_TO_RECEIVE', total: shipments },
		{ kind: 'LOW_STOCK', total: lowStock },
		{ kind: 'EXPIRING_STOCK', total: expiringStock }
	];
}

async function pharmacyWork(): Promise<WaitingWork[]> {
	const [requests, returns, lowStock, expiringStock] = await Promise.all([
		countRequestsToProcess(),
		countReturnsToReceive(),
		countLowStock(),
		countExpiringStock()
	]);
	return [
		{ kind: 'REQUEST_TO_REVIEW', total: requests.toReview },
		{ kind: 'REQUEST_TO_SHIP', total: requests.toShip },
		{ kind: 'RETURN_TO_RECEIVE', total: returns },
		{ kind: 'LOW_STOCK', total: lowStock },
		{ kind: 'EXPIRING_STOCK', total: expiringStock }
	];
}

export async function listWaitingWork(actor: Actor): Promise<WaitingWork[]> {
	const clinicGrants = grantsForRoles(actor.grants, CLINICAL_ROLES);
	const isPharmacist = grantsForRoles(actor.grants, STOCK_MANAGER_ROLES).length > 0;
	const [clinic, pharmacy] = await Promise.all([
		clinicGrants.length > 0 ? clinicWork({ ...actor, grants: clinicGrants }) : [],
		isPharmacist ? pharmacyWork() : []
	]);
	// Angka stok versi Farmasi CAM sudah mencakup semua IHC, jadi yang versi klinik tidak dihitung dua kali.
	const ownClinic = isPharmacist
		? clinic.filter((work) => !STOCK_KINDS.includes(work.kind))
		: clinic;
	return [...ownClinic, ...pharmacy].filter((work) => work.total > 0);
}
