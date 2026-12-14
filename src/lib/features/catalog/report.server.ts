import type { Paging } from '#lib/list-query.ts';
import { activeText, buildReport, textFilter, type ReportColumn } from '#lib/report.ts';
import { ITEM_TYPE_LABEL, type ItemType } from './constants.ts';
import { listItems, listUnitPage } from './service.server.ts';

// Laporan daftar obat/BHP dan satuan (D-81). Foto tidak ikut, hanya datanya.

export async function itemReport(query: Parameters<typeof listItems>[0]) {
	const { items, total } = await listItems(query);
	type Row = (typeof items)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Kode', value: (row) => row.code, width: 14 },
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Nama generik', value: (row) => row.genericName, width: 24 },
		{ header: 'Jenis', value: (row) => ITEM_TYPE_LABEL[row.itemType as ItemType], width: 10 },
		{ header: 'Satuan dasar', value: (row) => row.baseUnitName, width: 14 },
		{ header: 'Wajib batch', value: (row) => (row.requiresBatch ? 'Ya' : null), width: 12 },
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({
		title: 'Obat dan BHP',
		columns,
		rows: items,
		total,
		paging: query.paging,
		filters: [
			textFilter('Jenis', query.itemType && ITEM_TYPE_LABEL[query.itemType]),
			textFilter('Kode, nama, atau nama generik', query.search)
		]
	});
}

export async function unitReport(paging: Paging) {
	const { units, total } = await listUnitPage(paging);
	type Row = (typeof units)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nama', value: (row) => row.name },
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({ title: 'Satuan', columns, rows: units, total, paging });
}
