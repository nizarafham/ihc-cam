import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { requestListQuerySchema } from '#lib/features/stock-request/schema.ts';
import { listRequests } from '#lib/features/stock-request/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const query = requestListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const list = readListQuery(url.searchParams);

	const result = await listRequests(actor, { status: query.status ?? null, ...list });
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, paging: list.paging };
};
