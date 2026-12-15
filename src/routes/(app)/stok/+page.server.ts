import { STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
import { readStockQuery } from '#lib/features/inventory/schema.ts';
import { getStock } from '#lib/features/inventory/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_VIEWER_ROLES);
	const query = readStockQuery(url.searchParams);
	const stock = await withHttpErrors(() => getStock(actor, query));
	redirectPastLastPage(url, stock.total, query.paging);
	return { ...stock, paging: query.paging };
};
