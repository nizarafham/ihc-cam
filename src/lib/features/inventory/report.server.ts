import { getItem } from '#lib/features/catalog/service.server.ts';
import { formatCalendarDate, formatDateTime, formatNumber } from '#lib/format.ts';
import type { Paging } from '#lib/list-query.ts';
import { buildReport, rangeFilter, textFilter, type ReportColumn } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import {
	LEDGER_TXN_LABEL,
	NO_BATCH,
	REFERENCE_LABEL,
	STOCK_CONDITION_LABEL,
	type LedgerTxnType,
	type ReferenceType
} from './constants.ts';
import { expiryText } from './expiry-text.ts';
import {
	getExpiringStock,
	getLedger,
	getLowStock,
	getStock,
	listItemMinimumPage
} from './service.server.ts';

// Laporan stok, stok menipis, dan riwayat stok (D-81). Jumlah dalam satuan dasar (D-47).

type StockQuery = Parameters<typeof getStock>[1];
type StockRow = Awaited<ReturnType<typeof getStock>>['rows'][number];

function batchText(batch: StockRow['batches'][number]) {
	const qty = formatNumber(batch.qty);
	if (batch.batchNumber === NO_BATCH) return `Tanpa batch: ${qty}`;
	const expiry = batch.expiresOn ? formatCalendarDate(batch.expiresOn) : '-';
	const note = batch.isExpired
		? ', kedaluwarsa'
		: batch.isExpiringSoon
			? ', segera kedaluwarsa'
			: '';
	return `${batch.batchNumber} (ED ${expiry}${note}): ${qty}`;
}

function stockNote(row: StockRow) {
	const notes = [row.isLow && 'Menipis', !row.isActive && 'Item nonaktif'].filter(Boolean);
	return notes.length > 0 ? notes.join(', ') : null;
}

export async function stockReport(actor: Actor, query: StockQuery) {
	const { location, rows, total } = await getStock(actor, query);
	const columns: ReportColumn<StockRow>[] = [
		{ header: 'Kode', value: (row) => row.code, width: 14 },
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Saldo', value: (row) => row.qty, width: 10 },
		{ header: 'Minimum', value: (row) => row.minQty, width: 10 },
		{ header: 'Satuan', value: (row) => row.baseUnitName, width: 12 },
		{ header: 'Keterangan', value: stockNote, width: 16 },
		{
			header: 'Batch dan kedaluwarsa',
			value: (row) => row.batches.map(batchText).join('; ') || 'Habis',
			width: 40
		}
	];
	return buildReport({
		title: 'Stok',
		columns,
		rows,
		total,
		paging: query.paging,
		filters: [
			textFilter('Lokasi', location?.name),
			textFilter('Kode atau nama item', query.search),
			textFilter('Kondisi stok', query.condition && STOCK_CONDITION_LABEL[query.condition]),
			textFilter('Saldo kurang dari', query.below === null ? null : String(query.below))
		]
	});
}

export async function lowStockReport(actor: Actor, paging: Paging) {
	const { rows, total } = await getLowStock(actor, paging);
	type Row = (typeof rows)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Lokasi', value: (row) => row.locationName, width: 24 },
		{ header: 'Kode', value: (row) => row.code, width: 14 },
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Saldo', value: (row) => row.qty, width: 10 },
		{ header: 'Minimum', value: (row) => row.minQty, width: 10 },
		{ header: 'Kurang', value: (row) => row.minQty - row.qty, width: 10 },
		{ header: 'Satuan', value: (row) => row.baseUnitName, width: 12 }
	];
	return buildReport({ title: 'Stok Menipis', columns, rows, total, paging });
}

export async function expiringStockReport(actor: Actor, paging: Paging) {
	const { rows, total } = await getExpiringStock(actor, paging);
	type Row = (typeof rows)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Lokasi', value: (row) => row.locationName, width: 24 },
		{ header: 'Kode', value: (row) => row.code, width: 14 },
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Batch', value: (row) => row.batchNumber, width: 14 },
		{ header: 'Jumlah', value: (row) => row.qty, width: 10 },
		{ header: 'Satuan', value: (row) => row.baseUnitName, width: 12 },
		{ header: 'Kedaluwarsa', value: (row) => formatCalendarDate(row.expiresOn), width: 18 },
		{ header: 'Status', value: (row) => expiryText(row.daysLeft), width: 20 }
	];
	return buildReport({ title: 'Stok Kedaluwarsa', columns, rows, total, paging });
}

export async function ledgerReport(actor: Actor, query: Parameters<typeof getLedger>[1]) {
	const { locations, entries, total } = await getLedger(actor, query);
	type Row = (typeof entries)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Waktu', value: (row) => formatDateTime(row.createdAt) },
		{ header: 'Lokasi', value: (row) => row.locationName, width: 24 },
		{ header: 'Kode item', value: (row) => row.itemCode, width: 14 },
		{ header: 'Nama item', value: (row) => row.itemName, width: 28 },
		{
			header: 'Batch',
			value: (row) => (row.batchNumber === NO_BATCH ? null : row.batchNumber),
			width: 14
		},
		{ header: 'Jenis', value: (row) => LEDGER_TXN_LABEL[row.txnType as LedgerTxnType] },
		{ header: 'Jumlah', value: (row) => row.qtyDelta, width: 10 },
		{ header: 'Satuan', value: (row) => row.baseUnitName, width: 12 },
		{
			header: 'Referensi',
			value: (row) =>
				row.referenceType && row.referenceNumber
					? `${REFERENCE_LABEL[row.referenceType as ReferenceType]} ${row.referenceNumber}`
					: null,
			width: 32
		},
		{ header: 'Alasan', value: (row) => row.reason, width: 28 },
		{ header: 'Pelaku', value: (row) => row.actorName, width: 24 }
	];
	const location = locations.find((option) => option.id === query.locationId);
	return buildReport({
		title: 'Riwayat Stok',
		columns,
		rows: entries,
		total,
		paging: query.paging,
		filters: [
			textFilter('Lokasi', location?.name),
			// Saat disaring per item, semua baris berisi item yang sama.
			textFilter('Item', query.itemId ? entries[0]?.itemName : null),
			rangeFilter('Waktu', query.range)
		]
	});
}

// Tabel stok minimum per lokasi di halaman detail item. Belum diatur sama dengan 0 seperti di layar.
export async function itemMinimumReport(
	actor: Actor,
	itemId: number,
	query: Parameters<typeof listItemMinimumPage>[2]
) {
	const [{ item }, { minimums, total }] = await Promise.all([
		getItem(itemId),
		listItemMinimumPage(actor, itemId, query)
	]);
	type Row = (typeof minimums)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Lokasi', value: (row) => row.name, width: 32 },
		{
			header: `Stok minimum (${item.baseUnitName})`,
			value: (row) => row.minQty ?? 0,
			width: 20
		}
	];
	return buildReport({
		title: 'Stok Minimum per Lokasi',
		columns,
		rows: minimums,
		total,
		paging: query.paging,
		filters: [
			{ label: 'Item', value: `${item.name} (${item.code})` },
			textFilter('Nama lokasi atau perusahaan', query.search)
		]
	});
}
