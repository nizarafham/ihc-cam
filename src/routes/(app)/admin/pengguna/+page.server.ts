import { ROLES_MANAGING_USERS } from '#lib/features/account/constants.ts';
import { userListQuerySchema } from '#lib/features/account/schema.ts';
import { listUsers } from '#lib/features/account/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, ROLES_MANAGING_USERS);
	const { cari } = userListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const { paging } = readListQuery(url.searchParams);

	const result = await listUsers(actor, { search: cari, paging });
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging };
};
