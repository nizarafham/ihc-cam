import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { queueQuerySchema } from '#lib/features/encounter/schema.ts';
import { listQueue } from '#lib/features/encounter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, depends }) => {
	depends('app:antrean');
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const filter = queueQuerySchema.parse(Object.fromEntries(url.searchParams));
	const query = readListQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listQueue(actor, {
			...query,
			status: filter.status ?? null,
			triage: filter.triase ?? null,
			companyId: filter.ihc
		}),
		listCompanyOptions(actor)
	]);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, companies, paging: query.paging, now: new Date() };
};
