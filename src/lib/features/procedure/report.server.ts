import { formatDateTime } from '#lib/format.ts';
import { ALL_ROWS, DEFAULT_SORT } from '#lib/list-query.ts';
import { activeText, buildReport, textFilter, type ReportColumn } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import { listProcedurePrices } from './price.server.ts';
import { getProcedure, listProcedurePage } from './service.server.ts';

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

// Tabel harga per perusahaan di halaman detail tindakan. Tabelnya tanpa halaman, jadi semua baris.
export async function procedurePriceReport(actor: Actor, procedureId: number) {
	const [procedure, prices] = await Promise.all([
		getProcedure(procedureId),
		listProcedurePrices(actor, procedureId)
	]);
	type Row = (typeof prices)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Perusahaan', value: (row) => row.companyName, width: 28 },
		{
			header: 'Harga per tindakan (Rp)',
			value: (row) => (row.unitPriceCents === null ? 'Belum diatur' : row.unitPriceCents / 100),
			width: 22
		},
		{ header: 'Diubah oleh', value: (row) => row.changedByName, width: 24 },
		{ header: 'Diubah pada', value: (row) => row.changedAt && formatDateTime(row.changedAt) }
	];
	return buildReport({
		title: 'Harga per Perusahaan',
		columns,
		rows: prices,
		total: prices.length,
		paging: { page: 1, pageSize: ALL_ROWS, sort: DEFAULT_SORT },
		filters: [{ label: 'Tindakan', value: `${procedure.name} (${procedure.code})` }]
	});
}
