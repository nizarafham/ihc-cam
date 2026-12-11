import { STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import { countLowStock } from '#lib/features/inventory/service.server.ts';
import { requireUser } from '#lib/server/authz.ts';
import type { PageServerLoad } from './$types';

// Penanda stok menipis hanya untuk Farmasi CAM (D-54).
export const load: PageServerLoad = async ({ locals }) => {
	requireUser(locals);
	const isStockManager = locals.grants.some((grant) => STOCK_MANAGER_ROLES.includes(grant.role));
	return { lowStockCount: isStockManager ? await countLowStock() : null };
};
