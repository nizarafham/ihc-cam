import { companyNameFor } from '#lib/features/account/service.server.ts';
import { formatDateTime } from '#lib/format.ts';
import { buildReport, rangeFilter, textFilter, type ReportColumn } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import { STOCK_REQUEST_STATUS_LABEL, type StockRequestStatus } from './constants.ts';
import { listRequests, type RequestListQuery } from './service.server.ts';

// Laporan daftar permintaan stok (D-81).
export async function requestReport(actor: Actor, query: RequestListQuery) {
	const [{ requests, total }, clinicName] = await Promise.all([
		listRequests(actor, query),
		companyNameFor(actor, query.companyId)
	]);
	type Row = (typeof requests)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nomor permintaan', value: (row) => row.number, width: 28 },
		{ header: 'IHC', value: (row) => row.clinicName, width: 24 },
		{ header: 'Diajukan', value: (row) => formatDateTime(row.requestedAt) },
		{ header: 'Diajukan oleh', value: (row) => row.requesterName, width: 24 },
		{ header: 'Jumlah item', value: (row) => row.itemCount, width: 12 },
		{
			header: 'Status',
			value: (row) => STOCK_REQUEST_STATUS_LABEL[row.status as StockRequestStatus],
			width: 14
		}
	];
	return buildReport({
		title: 'Permintaan Stok',
		columns,
		rows: requests,
		total,
		paging: query.paging,
		filters: [
			textFilter('Nomor permintaan', query.search),
			textFilter('Status', query.status && STOCK_REQUEST_STATUS_LABEL[query.status]),
			textFilter('IHC', clinicName),
			rangeFilter('Tanggal diajukan', query.range)
		]
	});
}
