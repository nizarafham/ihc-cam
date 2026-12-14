import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { readPicVisitQuery } from '#lib/features/pic/schema.ts';
import { listPicVisits } from '#lib/features/pic/visit.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, PIC_ROLES);
	const query = readPicVisitQuery(url.searchParams);
	const result = await listPicVisits(actor, query, { requestId: locals.requestId });
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, paging: query.paging };
};
