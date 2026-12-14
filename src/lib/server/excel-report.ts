import writeExcelFile from 'write-excel-file/node';
import { todayInJakarta } from '#lib/dates.ts';
import type { Report, ReportName } from '#lib/report.ts';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// Batas panjang nama sheet di Excel.
const SHEET_NAME_MAX = 31;

// File Excel dari laporan daftar (D-81). Baris judul tebal dan tetap terlihat saat digulir.
export async function excelReportResponse(name: ReportName, report: Report): Promise<Response> {
	const header = report.headers.map((value) => ({ value, fontWeight: 'bold' as const }));
	const content = await writeExcelFile([header, ...report.rows], {
		columns: report.widths.map((width) => ({ width })),
		sheet: report.title.slice(0, SHEET_NAME_MAX),
		stickyRowsCount: 1
	}).toBuffer();
	return new Response(new Uint8Array(content), {
		headers: {
			'content-type': XLSX_TYPE,
			'content-disposition': `attachment; filename="${name}-${todayInJakarta()}.xlsx"`
		}
	});
}
