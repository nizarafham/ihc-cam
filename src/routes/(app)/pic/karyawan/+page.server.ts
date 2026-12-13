import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { listEmployees, listPicCompanies } from '#lib/features/pic/employee.server.ts';
import { employeeListQuerySchema } from '#lib/features/pic/schema.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, PIC_ROLES);
	// Field query memakai .catch, jadi parse tidak pernah gagal.
	const query = employeeListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const { paging } = readListQuery(url.searchParams);
	const companies = await listPicCompanies(actor);
	const company = companies.find((row) => row.companyId === query.perusahaan) ?? companies[0];
	if (!company) return { companies, company: null, result: null, paging };

	const result = await withHttpErrors(() =>
		listEmployees(
			actor,
			{ companyId: company.companyId, search: query.cari, paging },
			{ requestId: locals.requestId }
		)
	);
	if (result) redirectPastLastPage(url, result.total, paging);
	return { companies, company, result, paging };
};
