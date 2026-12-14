import { listCompanyOptions } from '#lib/features/account/service.server.ts';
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
	const [result, companies] = await Promise.all([
		listReturns(actor, {
			...list,
			status: query.status ?? null,
			search: query.cari,
			companyId: query.ihc
		}),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, companies, paging: list.paging };
};
