import { ROLE } from '#lib/features/account/constants.ts';
import { readAuditLogQuery } from '#lib/features/audit/schema.ts';
import { listAuditLogs } from '#lib/features/audit/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, ROLE.SUPERADMIN);
	const query = readAuditLogQuery(url.searchParams);
	const result = await listAuditLogs(query);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, paging: query.paging };
};
