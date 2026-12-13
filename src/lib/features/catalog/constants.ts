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

// Farmasi CAM mengelola master; Superadmin juga bisa (D-55).
export const CATALOG_MANAGER_ROLES: readonly Role[] = [ROLE.CAM_PHARMACIST, ROLE.SUPERADMIN];

export const AUDIT_ACTION = {
	UNIT_CREATED: 'UNIT_CREATED',
	UNIT_UPDATED: 'UNIT_UPDATED',
	ITEM_CREATED: 'ITEM_CREATED',
	ITEM_UPDATED: 'ITEM_UPDATED',
	ITEM_UNIT_ADDED: 'ITEM_UNIT_ADDED',
	ITEM_UNIT_DEACTIVATED: 'ITEM_UNIT_DEACTIVATED',
	ITEM_PRICE_SET: 'ITEM_PRICE_SET'
} as const;

export const AUDIT_ENTITY = {
	UNIT: 'unit',
	ITEM: 'inventory_item'
} as const;
