import { formatCalendarDate, formatNumber } from '#lib/format.ts';
import type { Paging } from '#lib/list-query.ts';
import {
	activeText,
	buildReport,
	rangeFilter,
	textFilter,
	type ReportColumn
} from '#lib/report.ts';
import { listReceipts, listSupplierPage } from './service.server.ts';

// Laporan daftar pemasok dan penerimaan barang (D-81).

export async function supplierReport(paging: Paging) {
	const { suppliers, total } = await listSupplierPage(paging);
	type Row = (typeof suppliers)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Telepon', value: (row) => row.phone, width: 16 },
		{ header: 'Alamat', value: (row) => row.address, width: 40 },
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({ title: 'Pemasok', columns, rows: suppliers, total, paging });
}

export async function receiptReport(query: Parameters<typeof listReceipts>[0]) {
	const { receipts, total } = await listReceipts(query);
	type Row = (typeof receipts)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nomor penerimaan', value: (row) => row.number, width: 28 },
		{ header: 'Tanggal terima', value: (row) => formatCalendarDate(row.receivedOn) },
		{ header: 'Pemasok', value: (row) => row.supplierName, width: 28 },
		{
			header: 'Jumlah barang',
			value: (row) =>
				row.quantities
					.map((quantity) => `${formatNumber(quantity.qty)} ${quantity.unitName}`)
					.join(', '),
			width: 28
		}
	];
	return buildReport({
		title: 'Penerimaan Barang',
		columns,
		rows: receipts,
		total,
		paging: query.paging,
		filters: [textFilter('Pemasok', query.search), rangeFilter('Tanggal terima', query.range)]
	});
}
