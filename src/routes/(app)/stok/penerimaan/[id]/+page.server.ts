import { RECEIPT_VIEWER_ROLES } from '#lib/features/purchasing/constants.ts';
import { getReceipt } from '#lib/features/purchasing/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { idParam } from '#lib/server/params.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireRole(locals, RECEIPT_VIEWER_ROLES);
	return withHttpErrors(() => getReceipt(idParam(params.id)));
};
