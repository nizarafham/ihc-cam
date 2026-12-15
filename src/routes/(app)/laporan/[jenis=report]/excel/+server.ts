import { REPORT_FORMAT } from '#lib/report.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { excelReportResponse } from '#lib/server/excel-report.ts';
import { REPORT_SOURCES } from '../report-sources.server.ts';
import type { RequestHandler } from './$types';

// File Excel dari baris yang sedang tampil di daftar asal (D-81).
export const GET: RequestHandler = async ({ locals, params, url }) => {
	const source = REPORT_SOURCES[params.jenis];
	const actor = requireRole(locals, source.roles);
	const report = await withHttpErrors(() =>
		source.build(actor, url.searchParams, {
			requestId: locals.requestId,
			format: REPORT_FORMAT.EXCEL
		})
	);
	return excelReportResponse(params.jenis, report);
};
