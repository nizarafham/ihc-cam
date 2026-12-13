import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { visitListQuerySchema } from '#lib/features/pic/schema.ts';
import { listPicVisits } from '#lib/features/pic/visit.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, PIC_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const query = visitListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const list = readListQuery(url.searchParams);
	const result = await listPicVisits(
		actor,
		{ search: query.cari, ...list },
		{ requestId: locals.requestId }
	);
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, paging: list.paging };
};
