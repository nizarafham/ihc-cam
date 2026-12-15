import { queryHref } from '#lib/list-query.ts';
import { REPORT_FORMAT, REPORT_OWNER_PARAM } from '#lib/report.ts';
import { openReport } from '../report-sources.server.ts';
import type { PageServerLoad } from './$types';

// Tampilan cetak (PDF) dari baris yang sedang tampil di daftar asal (D-81).
export const load: PageServerLoad = async (event) => {
	const { report, listHref } = await openReport(event, REPORT_FORMAT.PDF);
	// Id pemilik tabel sudah ada di path halaman asal.
	const search = queryHref(event.url.searchParams, { [REPORT_OWNER_PARAM]: null });
	return {
		report,
		listHref: `${listHref}${search === '?' ? '' : search}`,
		printedAt: new Date()
	};
};
