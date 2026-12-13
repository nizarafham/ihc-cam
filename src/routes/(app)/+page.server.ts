import { ROLE } from '#lib/features/account/constants.ts';
import { grantsForRoles } from '#lib/features/account/grants.ts';
import { CLINIC_DASHBOARD_ROLES } from '#lib/features/encounter/constants.ts';
import { countClinicWork } from '#lib/features/encounter/dashboard.server.ts';
import { STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import { countClinicLowStock, countLowStock } from '#lib/features/inventory/service.server.ts';
import { requireUser, type Actor } from '#lib/server/authz.ts';
import type { PageServerLoad } from './$types';

async function clinicSummary(actor: Actor) {
	const [work, lowStock] = await Promise.all([countClinicWork(actor), countClinicLowStock(actor)]);
	return {
		...work,
		lowStock,
		// Admin IHC melihat angkanya saja; halaman kunjungan dan stok hanya untuk dokter dan perawat.
		canOpenPages: actor.grants.some((grant) => grant.role === ROLE.CLINIC_STAFF)
	};
}

// Penanda stok menipis semua lokasi hanya untuk Farmasi CAM (D-54).
export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	const isStockManager = locals.grants.some((grant) => STOCK_MANAGER_ROLES.includes(grant.role));
	const clinicGrants = grantsForRoles(locals.grants, CLINIC_DASHBOARD_ROLES);
	const [lowStockCount, clinic] = await Promise.all([
		isStockManager ? countLowStock() : null,
		clinicGrants.length > 0 ? clinicSummary({ userId: user.id, grants: clinicGrants }) : null
	]);
	return { lowStockCount, clinic };
};
