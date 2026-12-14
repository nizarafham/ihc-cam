import writeExcelFile, { type Column } from 'write-excel-file/node';
import { todayInJakarta } from '#lib/dates.ts';
import { formatDateTime } from '#lib/format.ts';
import type { Actor } from '#lib/server/authz.ts';
import { rowNumber } from '#lib/table-rows.ts';
import { STOCK_REQUEST_STATUS_LABEL, type StockRequestStatus } from './constants.ts';
import { listRequests, type RequestListQuery } from './service.server.ts';

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type ExportRow = Awaited<ReturnType<typeof listRequests>>['requests'][number] & { no: number };

const header = (value: string) => ({ value, fontWeight: 'bold' as const });

const COLUMNS: Column<ExportRow>[] = [
	{ header: header('No.'), value: (row) => row.no, width: 6 },
	{ header: header('Nomor permintaan'), value: (row) => row.number, width: 28 },
	{ header: header('IHC'), value: (row) => row.clinicName, width: 24 },
	// Teks waktu Jakarta seperti di layar; sel tanggal Excel tidak menyimpan zona waktu.
	{ header: header('Diajukan'), value: (row) => formatDateTime(row.requestedAt), width: 20 },
	{ header: header('Diajukan oleh'), value: (row) => row.requesterName, width: 24 },
	{ header: header('Jumlah item'), value: (row) => row.itemCount, width: 12 },
	{
		header: header('Status'),
		value: (row) => STOCK_REQUEST_STATUS_LABEL[row.status as StockRequestStatus],
		width: 14
	}
];

// Isinya baris yang sedang tampil di daftar: filter, urutan, halaman, dan jumlah baris yang sama.
export async function exportRequestList(actor: Actor, query: RequestListQuery) {
	const { requests, total } = await listRequests(actor, query);
	const rows = requests.map((request, index) => ({
		...request,
		no: rowNumber(index, total, query.paging)
	}));
	const content = await writeExcelFile(rows, {
		columns: COLUMNS,
		sheet: 'Permintaan Stok'
	}).toBuffer();
	return { content, fileName: `permintaan-stok-${todayInJakarta()}.xlsx` };
}
