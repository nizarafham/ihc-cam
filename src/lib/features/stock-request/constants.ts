import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { CLINIC_STOCK_ROLES } from '#lib/features/inventory/constants.ts';

export const STOCK_REQUEST_STATUS = {
	SUBMITTED: 'SUBMITTED',
	APPROVED: 'APPROVED',
	REJECTED: 'REJECTED',
	SHIPPED: 'SHIPPED',
	RECEIVED: 'RECEIVED'
} as const;

export type StockRequestStatus = (typeof STOCK_REQUEST_STATUS)[keyof typeof STOCK_REQUEST_STATUS];

export const STOCK_REQUEST_STATUSES: readonly StockRequestStatus[] =
	Object.values(STOCK_REQUEST_STATUS);

export const STOCK_REQUEST_STATUS_LABEL: Record<StockRequestStatus, string> = {
	SUBMITTED: 'Diajukan',
	APPROVED: 'Disetujui',
	REJECTED: 'Ditolak',
	SHIPPED: 'Dikirim',
	RECEIVED: 'Diterima'
};

// Satu-satunya peta transisi permintaan stok (aturan domain 5).
export const STOCK_REQUEST_TRANSITIONS: Record<StockRequestStatus, readonly StockRequestStatus[]> =
	{
		SUBMITTED: [STOCK_REQUEST_STATUS.APPROVED, STOCK_REQUEST_STATUS.REJECTED],
		APPROVED: [STOCK_REQUEST_STATUS.SHIPPED],
		REJECTED: [],
		SHIPPED: [STOCK_REQUEST_STATUS.RECEIVED],
		RECEIVED: []
	};

export function canTransition(from: StockRequestStatus, to: StockRequestStatus): boolean {
	return STOCK_REQUEST_TRANSITIONS[from].includes(to);
}

// Status yang sudah punya pengiriman, jadi boleh dilihat Purchasing dan punya surat jalan (D-50).
export const SHIPPED_STATUSES: readonly StockRequestStatus[] = [
	STOCK_REQUEST_STATUS.SHIPPED,
	STOCK_REQUEST_STATUS.RECEIVED
];

export const REVIEW_DECISION = { APPROVE: 'APPROVE', REJECT: 'REJECT' } as const;
export type ReviewDecision = (typeof REVIEW_DECISION)[keyof typeof REVIEW_DECISION];

// Perawat dan Dokter IHC mengajukan dan menerima untuk klinik dalam scope-nya (D-42).
export const REQUESTER_ROLES: readonly Role[] = CLINIC_STOCK_ROLES;
// Farmasi CAM meninjau dan mengirim.
export const REVIEWER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST];
export const REQUEST_VIEWER_ROLES: readonly Role[] = [
	...REVIEWER_ROLES,
	ROLE.PURCHASING,
	...REQUESTER_ROLES
];

export const REQUEST_MAX_ITEMS = 100;

export const AUDIT_ACTION = {
	SUBMITTED: 'STOCK_REQUEST_SUBMITTED',
	APPROVED: 'STOCK_REQUEST_APPROVED',
	REJECTED: 'STOCK_REQUEST_REJECTED',
	SHIPPED: 'STOCK_REQUEST_SHIPPED',
	RECEIVED: 'STOCK_REQUEST_RECEIVED'
} as const;

export const AUDIT_ENTITY = {
	STOCK_REQUEST: 'stock_request'
} as const;
