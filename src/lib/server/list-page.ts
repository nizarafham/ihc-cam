import { redirect } from '@sveltejs/kit';
import { LIST_PARAM, listParam, queryHref, type Paging } from '#lib/list-query.ts';
import { lastPage } from '#lib/page-numbers.ts';

// Daftar bisa menyusut saat dibuka, misalnya antrean. Tanpa ini halaman terakhir
// terlihat kosong padahal halaman sebelumnya masih berisi.
export function redirectPastLastPage(
	url: URL,
	total: number,
	paging: Paging,
	prefix?: string
): void {
	const last = lastPage(total, paging.pageSize);
	if (paging.page <= last) return;
	const query = queryHref(url.searchParams, {
		[listParam(LIST_PARAM.PAGE, prefix)]: String(last)
	});
	redirect(307, `${url.pathname}${query}`);
}
