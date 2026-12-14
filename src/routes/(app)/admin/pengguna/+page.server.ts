import { ROLES_MANAGING_USERS } from '#lib/features/account/constants.ts';
import { readUserListQuery } from '#lib/features/account/schema.ts';
import { listUsers } from '#lib/features/account/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, ROLES_MANAGING_USERS);
	const query = readUserListQuery(url.searchParams);
	const result = await listUsers(actor, query);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, paging: query.paging };
};
