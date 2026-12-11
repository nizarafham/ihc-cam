import { STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import { ledgerListQuerySchema } from '#lib/features/inventory/schema.ts';
import { getLedger } from '#lib/features/inventory/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_MANAGER_ROLES);
	// Semua field opsional dengan .catch, jadi parse tidak pernah gagal.
	const query = ledgerListQuerySchema.parse(Object.fromEntries(url.searchParams));

	const list = readListQuery(url.searchParams);

	const ledger = await withHttpErrors(() =>
		getLedger(actor, { locationId: query.lokasi, itemId: query.item, ...list })
	);
	redirectPastLastPage(url, ledger.total, list.paging);
	return { ...ledger, paging: list.paging };
};
