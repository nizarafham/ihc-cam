import { ROLE, type Role } from '#lib/features/account/constants.ts';
import { CLINIC_STOCK_ROLES } from '#lib/features/inventory/constants.ts';

export const STOCK_RETURN_STATUS = {
	SENT: 'SENT',
	RECEIVED: 'RECEIVED'
} as const;

export type StockReturnStatus = (typeof STOCK_RETURN_STATUS)[keyof typeof STOCK_RETURN_STATUS];

export const STOCK_RETURN_STATUSES: readonly StockReturnStatus[] =
	Object.values(STOCK_RETURN_STATUS);

export const STOCK_RETURN_STATUS_LABEL: Record<StockReturnStatus, string> = {
	SENT: 'Dikirim',
	RECEIVED: 'Diterima'
};

// Satu-satunya peta transisi retur (aturan domain 5, D-56).
export const STOCK_RETURN_TRANSITIONS: Record<StockReturnStatus, readonly StockReturnStatus[]> = {
	SENT: [STOCK_RETURN_STATUS.RECEIVED],
	RECEIVED: []
};

export function canTransition(from: StockReturnStatus, to: StockReturnStatus): boolean {
	return STOCK_RETURN_TRANSITIONS[from].includes(to);
}

// Perawat dan Dokter IHC mengirim retur dari kliniknya; Farmasi CAM menerima di gudang (D-56).
export const SENDER_ROLES: readonly Role[] = CLINIC_STOCK_ROLES;
export const RECEIVER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST];
export const RETURN_VIEWER_ROLES: readonly Role[] = [...RECEIVER_ROLES, ...SENDER_ROLES];

export const RETURN_MAX_LINES = 200;

export const AUDIT_ACTION = {
	SENT: 'STOCK_RETURN_SENT',
	RECEIVED: 'STOCK_RETURN_RECEIVED'
} as const;

export const AUDIT_ENTITY = {
	STOCK_RETURN: 'stock_return'
} as const;
