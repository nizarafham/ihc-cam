import { activeText, buildReport, textFilter, type ReportColumn } from '#lib/report.ts';
import { listProcedurePage } from './service.server.ts';

// Laporan daftar tindakan (D-81).
export async function procedureReport(query: Parameters<typeof listProcedurePage>[0]) {
	const { procedures, total } = await listProcedurePage(query);
	type Row = (typeof procedures)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Kode', value: (row) => row.code, width: 14 },
		{ header: 'Nama', value: (row) => row.name, width: 32 },
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({
		title: 'Tindakan',
		columns,
		rows: procedures,
		total,
		paging: query.paging,
		filters: [textFilter('Kode atau nama', query.search)]
	});
}
