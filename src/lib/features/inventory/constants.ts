import { ROLE, type Role } from '#lib/features/account/constants.ts';

export const LOCATION_KIND = {
	CAM_WAREHOUSE: 'CAM_WAREHOUSE',
	CLINIC: 'CLINIC'
} as const;

export type LocationKind = (typeof LOCATION_KIND)[keyof typeof LOCATION_KIND];

export const WAREHOUSE_NAME = 'Gudang Farmasi CAM';
// Kode gudang di nomor dokumen (D-79), jadi tidak boleh dipakai klinik.
export const WAREHOUSE_CODE = 'CAM';

// Batch pengganti untuk item tanpa wajib batch (D-48).
export const NO_BATCH = '';

// Stok diperingatkan sejak 90 hari sebelum kedaluwarsa (D-86).
export const EXPIRY_WARNING_DAYS = 90;

export const LEDGER_TXN_TYPE = {
	OPENING_BALANCE: 'OPENING_BALANCE',
	PURCHASE_RECEIPT: 'PURCHASE_RECEIPT',
	ADJUSTMENT: 'ADJUSTMENT',
	REQUEST_SHIP_OUT: 'REQUEST_SHIP_OUT',
	REQUEST_RECEIVE_IN: 'REQUEST_RECEIVE_IN',
	RETURN_OUT: 'RETURN_OUT',
	RETURN_IN: 'RETURN_IN',
	DISPENSE_OUT: 'DISPENSE_OUT',
	DISPENSE_CANCEL_IN: 'DISPENSE_CANCEL_IN'
} as const;

export type LedgerTxnType = (typeof LEDGER_TXN_TYPE)[keyof typeof LEDGER_TXN_TYPE];

export const LEDGER_TXN_LABEL: Record<LedgerTxnType, string> = {
	OPENING_BALANCE: 'Stok awal',
	PURCHASE_RECEIPT: 'Penerimaan barang',
	ADJUSTMENT: 'Penyesuaian',
	REQUEST_SHIP_OUT: 'Kirim ke IHC',
	REQUEST_RECEIVE_IN: 'Terima dari gudang',
	RETURN_OUT: 'Retur ke gudang',
	RETURN_IN: 'Terima retur',
	DISPENSE_OUT: 'Pemberian obat',
	DISPENSE_CANCEL_IN: 'Batal pemberian obat'
};

// Jenis yang boleh dibuat manual lewat halaman penyesuaian (D-58).
export const MANUAL_TXN_TYPES = [
	LEDGER_TXN_TYPE.OPENING_BALANCE,
	LEDGER_TXN_TYPE.ADJUSTMENT
] as const;

export type ManualTxnType = (typeof MANUAL_TXN_TYPES)[number];

export const REFERENCE_TYPE = {
	PURCHASE_RECEIPT: 'purchase_receipt',
	STOCK_REQUEST: 'stock_request',
	STOCK_RETURN: 'stock_return',
	DISPENSING: 'dispensing'
} as const;

export type ReferenceType = (typeof REFERENCE_TYPE)[keyof typeof REFERENCE_TYPE];

export const REFERENCE_LABEL: Record<ReferenceType, string> = {
	purchase_receipt: 'Penerimaan',
	stock_request: 'Permintaan',
	stock_return: 'Retur',
	dispensing: 'Pemberian obat'
};

// Filter kondisi di halaman stok. Nilainya tampil di URL.
export const STOCK_CONDITION = { LOW: 'menipis', EMPTY: 'habis' } as const;
export type StockCondition = (typeof STOCK_CONDITION)[keyof typeof STOCK_CONDITION];
export const STOCK_CONDITION_LABEL: Record<StockCondition, string> = {
	menipis: 'Di bawah minimum',
	habis: 'Habis'
};

// Farmasi CAM mengelola stok semua lokasi (D-42, D-58).
export const STOCK_MANAGER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST];

// Role klinik melihat stok klinik dalam scope-nya.
export const CLINIC_STOCK_ROLES: readonly Role[] = [ROLE.CLINIC_STAFF];

export const STOCK_VIEWER_ROLES: readonly Role[] = [...STOCK_MANAGER_ROLES, ...CLINIC_STOCK_ROLES];

export const AUDIT_ACTION = {
	STOCK_MINIMUM_SET: 'STOCK_MINIMUM_SET'
} as const;

export const AUDIT_ENTITY = {
	STOCK_MINIMUM: 'stock_minimum'
} as const;
