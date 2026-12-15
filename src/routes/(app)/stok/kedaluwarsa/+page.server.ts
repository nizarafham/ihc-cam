import { STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
import { getExpiringStock } from '#lib/features/inventory/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_VIEWER_ROLES);
	const { paging } = readListQuery(url.searchParams);
	const result = await getExpiringStock(actor, paging);
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging };
};
