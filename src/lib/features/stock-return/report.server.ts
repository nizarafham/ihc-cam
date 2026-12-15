import { companyNameFor } from '#lib/features/account/service.server.ts';
import { formatDateTime, formatNumber } from '#lib/format.ts';
import { buildReport, rangeFilter, textFilter, type ReportColumn } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import { STOCK_RETURN_STATUS_LABEL, type StockReturnStatus } from './constants.ts';
import { listReturns, type ReturnListQuery } from './service.server.ts';

// Laporan daftar retur stok (D-81).
export async function returnReport(actor: Actor, query: ReturnListQuery) {
	const [{ returns, total }, clinicName] = await Promise.all([
		listReturns(actor, query),
		companyNameFor(actor, query.companyId)
	]);
	type Row = (typeof returns)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nomor retur', value: (row) => row.number, width: 28 },
		{ header: 'IHC', value: (row) => row.clinicName, width: 24 },
		{ header: 'Dikirim', value: (row) => formatDateTime(row.sentAt) },
		{ header: 'Dikirim oleh', value: (row) => row.senderName, width: 24 },
		{
			header: 'Jumlah barang',
			value: (row) =>
				row.quantities
					.map((quantity) => `${formatNumber(quantity.qty)} ${quantity.unitName}`)
					.join(', '),
			width: 28
		},
		{
			header: 'Status',
			value: (row) => STOCK_RETURN_STATUS_LABEL[row.status as StockReturnStatus],
			width: 14
		}
	];
	return buildReport({
		title: 'Retur Stok',
		columns,
		rows: returns,
		total,
		paging: query.paging,
		filters: [
			textFilter('Nomor retur', query.search),
			textFilter('Status', query.status && STOCK_RETURN_STATUS_LABEL[query.status]),
			textFilter('IHC', clinicName),
			rangeFilter('Tanggal dikirim', query.range)
		]
	});
}
