import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { readRequestListQuery } from '#lib/features/stock-request/schema.ts';
import { listRequests } from '#lib/features/stock-request/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	const query = readRequestListQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listRequests(actor, query),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, companies, paging: query.paging };
};
