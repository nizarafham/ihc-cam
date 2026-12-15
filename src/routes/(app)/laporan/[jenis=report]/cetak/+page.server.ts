import { queryHref } from '#lib/list-query.ts';
import { REPORT_FORMAT, REPORT_OWNER_PARAM } from '#lib/report.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { REPORT_SOURCES } from '../report-sources.server.ts';
import type { PageServerLoad } from './$types';

// Tampilan cetak (PDF) dari baris yang sedang tampil di daftar asal (D-81).
export const load: PageServerLoad = async ({ locals, params, url }) => {
	const source = REPORT_SOURCES[params.jenis];
	const actor = requireRole(locals, source.roles);
	const report = await withHttpErrors(() =>
		source.build(actor, url.searchParams, {
			requestId: locals.requestId,
			format: REPORT_FORMAT.PDF
		})
	);
	// Id pemilik tabel sudah ada di path halaman asal.
	const search = queryHref(url.searchParams, { [REPORT_OWNER_PARAM]: null });
	return {
		report,
		listHref: `${source.listHref(url.searchParams)}${search === '?' ? '' : search}`,
		printedAt: new Date()
	};
};
