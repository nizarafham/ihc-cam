import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { readRequestListQuery } from '#lib/features/stock-request/schema.ts';
import { listRequests } from '#lib/features/stock-request/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { PageServerLoad } from './$types';

// Tampilan cetak (PDF) dari baris yang sedang tampil di /stok/permintaan (D-81).
export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	const query = readRequestListQuery(url.searchParams);
	const [result, companies] = await Promise.all([
		listRequests(actor, query),
		listCompanyOptions(actor)
	]);
	const clinicName = companies.find((company) => company.companyId === query.companyId)?.name;
	return {
		...result,
		paging: query.paging,
		filters: {
			status: query.status,
			search: query.search,
			clinicName: clinicName ?? null,
			range: query.range
		}
	};
};
