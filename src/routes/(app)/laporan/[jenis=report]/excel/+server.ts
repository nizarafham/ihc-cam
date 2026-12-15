import { REPORT_FORMAT } from '#lib/report.ts';
import { excelReportResponse } from '#lib/server/excel-report.ts';
import { openReport } from '../report-sources.server.ts';
import type { RequestHandler } from './$types';

// File Excel dari baris yang sedang tampil di daftar asal (D-81).
export const GET: RequestHandler = async (event) => {
	const { report } = await openReport(event, REPORT_FORMAT.EXCEL);
	return excelReportResponse(event.params.jenis, report);
};
