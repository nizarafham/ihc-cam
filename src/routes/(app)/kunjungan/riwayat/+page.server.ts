import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { readVisitHistoryQuery } from '#lib/features/encounter/schema.ts';
import { listVisitHistory } from '#lib/features/encounter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const query = readVisitHistoryQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listVisitHistory(actor, query),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, companies, paging: query.paging };
};
