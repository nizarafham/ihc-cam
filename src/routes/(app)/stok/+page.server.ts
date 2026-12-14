import { STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
import { stockListQuerySchema } from '#lib/features/inventory/schema.ts';
import { getStock } from '#lib/features/inventory/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_VIEWER_ROLES);
	const query = stockListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const { paging } = readListQuery(url.searchParams);

	const stock = await withHttpErrors(() =>
		getStock(actor, {
			locationId: query.lokasi,
			search: query.cari,
			condition: query.kondisi ?? null,
			below: query.kurang ?? null,
			paging
		})
	);
	redirectPastLastPage(url, stock.total, paging);
	return { ...stock, paging };
};
