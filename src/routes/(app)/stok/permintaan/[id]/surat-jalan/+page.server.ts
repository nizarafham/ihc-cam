import { error } from '@sveltejs/kit';
import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { getRequest } from '#lib/features/stock-request/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { idParam } from '#lib/server/params.ts';
import type { PageServerLoad } from './$types';

// Surat jalan hanya ada setelah barang dikirim; tanpa nilai rupiah (D-49, D-50).
export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	const { request, items, permissions } = await withHttpErrors(() =>
		getRequest(actor, idParam(params.id))
	);
	if (!permissions.hasDeliveryNote) error(404, 'Data tidak ditemukan.');
	return { request, items };
};
