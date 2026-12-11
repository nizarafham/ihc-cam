import { visitHistoryQuerySchema } from '#lib/features/encounter/schema.ts';
import { listVisitHistory } from '#lib/features/encounter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const query = visitHistoryQuerySchema.parse(Object.fromEntries(url.searchParams));
	const list = readListQuery(url.searchParams);
	const result = await listVisitHistory(actor, { search: query.cari, ...list });
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, paging: list.paging };
};
