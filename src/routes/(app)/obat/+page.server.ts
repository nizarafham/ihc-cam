import { CATALOG_MANAGER_ROLES } from '#lib/features/catalog/constants.ts';
import { itemListQuerySchema } from '#lib/features/catalog/schema.ts';
import { listItems } from '#lib/features/catalog/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, CATALOG_MANAGER_ROLES);
	const { cari, jenis } = itemListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const { paging } = readListQuery(url.searchParams);

	const result = await listItems({ search: cari, itemType: jenis || null, paging });
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging };
};
