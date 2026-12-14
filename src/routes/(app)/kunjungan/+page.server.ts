import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { readQueueQuery } from '#lib/features/encounter/schema.ts';
import { listQueue } from '#lib/features/encounter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, depends }) => {
	depends('app:antrean');
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const query = readQueueQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listQueue(actor, query),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, companies, paging: query.paging, now: new Date() };
};
