import { RECEIPT_VIEWER_ROLES } from '#lib/features/purchasing/constants.ts';
import { readReceiptListQuery } from '#lib/features/purchasing/schema.ts';
import { listReceipts } from '#lib/features/purchasing/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, RECEIPT_VIEWER_ROLES);
	const query = readReceiptListQuery(url.searchParams);
	const result = await listReceipts(query);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, paging: query.paging };
};
