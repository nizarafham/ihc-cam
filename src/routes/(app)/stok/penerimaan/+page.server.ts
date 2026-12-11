import { RECEIPT_VIEWER_ROLES } from '#lib/features/purchasing/constants.ts';
import { receiptListQuerySchema } from '#lib/features/purchasing/schema.ts';
import { listReceipts } from '#lib/features/purchasing/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, RECEIPT_VIEWER_ROLES);
	const { cari } = receiptListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const list = readListQuery(url.searchParams);

	const result = await listReceipts({ search: cari, ...list });
	redirectPastLastPage(url, result.total, list.paging);
	return { ...result, paging: list.paging };
};
