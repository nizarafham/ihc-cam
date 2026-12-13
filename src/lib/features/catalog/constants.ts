import { ROLE, type Role } from '#lib/features/account/constants.ts';

export const ITEM_TYPE = {
	MEDICATION: 'MEDICATION',
	BHP: 'BHP'
} as const;

export type ItemType = (typeof ITEM_TYPE)[keyof typeof ITEM_TYPE];

export const ITEM_TYPES: readonly ItemType[] = Object.values(ITEM_TYPE);

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
	MEDICATION: 'Obat',
	BHP: 'BHP'
};

// Nomor batch pabrik tidak dicatat (D-71); "batch" di aplikasi berarti kelompok stok per tanggal kedaluwarsa.
export const BATCH_HELP =
	'Ya: stok dipisah per tanggal kedaluwarsa. Yang paling cepat kedaluwarsa dikeluarkan lebih dulu, dan yang sudah kedaluwarsa tidak diberikan. Tidak: stok dihitung satu jumlah tanpa tanggal kedaluwarsa. Tidak bisa diubah setelah item punya transaksi stok.';

// Awalan parameter URL dua daftar di halaman detail item, misalnya `harga.cari`.
export const ITEM_DETAIL_LIST = { MINIMUM: 'lokasi', PRICE: 'harga' } as const;

// Foto dikompres di browser sampai batas ini; server tetap menolak yang lebih besar (D-78).
export const MAX_PHOTO_BYTES = 200 * 1024;

export const PHOTO_CONTENT_TYPE = {
	JPEG: 'image/jpeg',
	PNG: 'image/png',
	WEBP: 'image/webp'
} as const;

export type PhotoContentType = (typeof PHOTO_CONTENT_TYPE)[keyof typeof PHOTO_CONTENT_TYPE];

export const PHOTO_CONTENT_TYPES: readonly PhotoContentType[] = Object.values(PHOTO_CONTENT_TYPE);

// Farmasi CAM mengelola master; Superadmin juga bisa (D-55).
export const CATALOG_MANAGER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST, ROLE.SUPERADMIN];

export const AUDIT_ACTION = {
	UNIT_CREATED: 'UNIT_CREATED',
	UNIT_UPDATED: 'UNIT_UPDATED',
	ITEM_CREATED: 'ITEM_CREATED',
	ITEM_UPDATED: 'ITEM_UPDATED',
	ITEM_UNIT_ADDED: 'ITEM_UNIT_ADDED',
	ITEM_UNIT_DEACTIVATED: 'ITEM_UNIT_DEACTIVATED',
	ITEM_PRICE_SET: 'ITEM_PRICE_SET',
	ITEM_PHOTO_SET: 'ITEM_PHOTO_SET'
} as const;

export const AUDIT_ENTITY = {
	UNIT: 'unit',
	ITEM: 'inventory_item'
} as const;
