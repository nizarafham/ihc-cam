import { error } from '@sveltejs/kit';
import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { getEmployeeMcu, listPicCompanies } from '#lib/features/pic/employee.server.ts';
import { employeeQuerySchema, mcuPatientIdSchema } from '#lib/features/pic/schema.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const actor = requireRole(locals, PIC_ROLES);
	const patientId = mcuPatientIdSchema.safeParse(params.id);
	const query = employeeQuerySchema.safeParse(Object.fromEntries(url.searchParams));
	if (!patientId.success || !query.success) error(404, 'Data tidak ditemukan.');

	const companies = await listPicCompanies(actor);
	const company = companies.find((row) => row.companyId === query.data.perusahaan) ?? companies[0];
	if (!company) error(404, 'Data tidak ditemukan.');

	const detail = await withHttpErrors(() =>
		getEmployeeMcu(
			actor,
			{
				companyId: company.companyId,
				patientId: patientId.data,
				employeeNumber: query.data.nik
			},
			{ requestId: locals.requestId }
		)
	);
	return { ...detail, company };
};
