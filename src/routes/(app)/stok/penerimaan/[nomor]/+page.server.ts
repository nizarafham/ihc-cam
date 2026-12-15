import { RECEIPT_VIEWER_ROLES } from '#lib/features/purchasing/constants.ts';
import { findReceiptId, getReceipt } from '#lib/features/purchasing/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireRole(locals, RECEIPT_VIEWER_ROLES);
	return withHttpErrors(async () => getReceipt(await findReceiptId(params.nomor)));
};
