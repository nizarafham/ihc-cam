import { formatCalendarDate } from './format.ts';
import { ALL_ROWS, type DateRange, type Paging } from './list-query.ts';
import { lastPage } from './page-numbers.ts';
import { rowNumber } from './table-rows.ts';

// Laporan Excel dan PDF dari baris yang sedang tampil di daftar: filter, urutan, halaman, dan
// jumlah baris yang sama (D-81). Nilainya dipakai di URL /laporan/<nama> dan nama file.
export const REPORT = {
	VISIT_QUEUE: 'kunjungan',
	VISIT_HISTORY: 'riwayat-kunjungan',
	FOLLOW_UP: 'jadwal-kontrol',
	PIC_EMPLOYEES: 'karyawan',
	PIC_VISITS: 'kunjungan-ihc',
	ITEMS: 'obat-bhp',
	UNITS: 'satuan',
	PROCEDURES: 'tindakan',
	STOCK: 'stok',
	LOW_STOCK: 'stok-menipis',
	EXPIRING_STOCK: 'stok-kedaluwarsa',
	LEDGER: 'riwayat-stok',
	SUPPLIERS: 'pemasok',
	RECEIPTS: 'penerimaan-barang',
	STOCK_REQUESTS: 'permintaan-stok',
	STOCK_RETURNS: 'retur-stok',
	USERS: 'pengguna',
	CLINICS: 'ihc',
	AUDIT_LOG: 'audit-log',
	// Tabel di halaman detail; id pemiliknya dibawa lewat REPORT_OWNER_PARAM.
	ITEM_MINIMUMS: 'stok-minimum-obat',
	ITEM_PRICES: 'harga-obat',
	PROCEDURE_PRICES: 'harga-tindakan',
	PATIENT_VISITS: 'kunjungan-pasien'
} as const;
export type ReportName = (typeof REPORT)[keyof typeof REPORT];

// Id item, tindakan, atau pasien pemilik tabel di halaman detail.
export const REPORT_OWNER_PARAM = 'id';

export const REPORT_FORMAT = { EXCEL: 'excel', PDF: 'pdf' } as const;
export type ReportFormat = (typeof REPORT_FORMAT)[keyof typeof REPORT_FORMAT];

// Angka tetap angka supaya bisa dihitung di Excel. Waktu ditulis sebagai teks Jakarta seperti di
// layar, karena sel tanggal Excel tidak menyimpan zona waktu.
export type ReportCell = string | number | null;
export type ReportFilter = { label: string; value: string };

export type Report = {
	title: string;
	pageText: string;
	total: number;
	filters: ReportFilter[];
	headers: string[];
	// Lebar kolom Excel dalam jumlah karakter.
	widths: number[];
	rows: ReportCell[][];
};

export type ReportColumn<Row> = {
	header: string;
	value: (row: Row) => ReportCell;
	width?: number;
};

const NUMBER_WIDTH = 6;
const DEFAULT_WIDTH = 20;

// Kolom No. ditambahkan di depan dengan nomor yang sama dengan di layar.
export function buildReport<Row>({
	title,
	columns,
	rows,
	total,
	paging,
	filters = []
}: {
	title: string;
	columns: ReportColumn<Row>[];
	rows: readonly Row[];
	total: number;
	paging: Paging;
	filters?: (ReportFilter | null)[];
}): Report {
	return {
		title,
		pageText:
			paging.pageSize === ALL_ROWS
				? 'Semua baris'
				: `${paging.page} dari ${lastPage(total, paging.pageSize)}`,
		total,
		filters: filters.filter((filter) => filter !== null),
		headers: ['No.', ...columns.map((column) => column.header)],
		widths: [NUMBER_WIDTH, ...columns.map((column) => column.width ?? DEFAULT_WIDTH)],
		rows: rows.map((row, index) => [
			rowNumber(index, total, paging),
			...columns.map((column) => column.value(row))
		])
	};
}

// Sama dengan teks ActiveBadge.
export function activeText(isActive: boolean): string {
	return isActive ? 'Aktif' : 'Nonaktif';
}

// Filter yang tidak diisi tidak ditulis di laporan.
export function textFilter(label: string, value: string | null | undefined): ReportFilter | null {
	return value ? { label, value } : null;
}

export function rangeFilter(label: string, { from, until }: DateRange): ReportFilter | null {
	if (!from && !until) return null;
	const text = (date: string | null) => (date ? formatCalendarDate(date) : '...');
	return { label, value: `${text(from)} s.d. ${text(until)}` };
}
