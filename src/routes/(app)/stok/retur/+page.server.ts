import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { RETURN_VIEWER_ROLES } from '#lib/features/stock-return/constants.ts';
import { readReturnListQuery } from '#lib/features/stock-return/schema.ts';
import { listReturns } from '#lib/features/stock-return/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, RETURN_VIEWER_ROLES);
	const query = readReturnListQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listReturns(actor, query),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, companies, paging: query.paging };
};
