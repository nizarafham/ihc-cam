import { STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import { readLedgerQuery } from '#lib/features/inventory/schema.ts';
import { getLedger } from '#lib/features/inventory/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_MANAGER_ROLES);
	const query = readLedgerQuery(url.searchParams);
	const ledger = await withHttpErrors(() => getLedger(actor, query));
	redirectPastLastPage(url, ledger.total, query.paging);
	return { ...ledger, paging: query.paging };
};
