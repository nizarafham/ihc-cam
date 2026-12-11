import { RETURN_VIEWER_ROLES } from '#lib/features/stock-return/constants.ts';
import { returnListQuerySchema } from '#lib/features/stock-return/schema.ts';
import { listReturns } from '#lib/features/stock-return/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, RETURN_VIEWER_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const query = returnListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const list = readListQuery(url.searchParams);

	const result = await listReturns(actor, { status: query.status ?? null, ...list });
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, paging: list.paging };
};
