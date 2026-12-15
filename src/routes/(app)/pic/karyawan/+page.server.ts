import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { listEmployees, listPicCompanies } from '#lib/features/pic/employee.server.ts';
import { readEmployeeListQuery } from '#lib/features/pic/schema.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, PIC_ROLES);
	const { companyId, search, paging } = readEmployeeListQuery(url.searchParams);
	const companies = await listPicCompanies(actor);
	const company = companies.find((row) => row.companyId === companyId) ?? companies[0];
	if (!company) return { companies, company: null, result: null, paging };

	const result = await withHttpErrors(() =>
		listEmployees(
			actor,
			{ companyId: company.companyId, search, paging },
			{ requestId: locals.requestId }
		)
	);
	if (result) redirectPastLastPage(url, result.total, paging);
	return { companies, company, result, paging };
};
