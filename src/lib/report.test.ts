import { describe, expect, it } from 'vitest';
import { ALL_ROWS, SORT_BY, SORT_DIRECTION, type Paging } from './list-query.ts';
import { activeText, buildReport, rangeFilter, textFilter } from './report.ts';

const paging = (overrides: Partial<Paging> = {}): Paging => ({
	page: 2,
	pageSize: 2,
	sort: { by: SORT_BY.NUMBER, direction: SORT_DIRECTION.ASC },
	...overrides
});

const rows = [
	{ name: 'Kasa steril', qty: 5, note: null },
	{ name: 'Sarung tangan', qty: 0, note: 'Habis' }
];

const report = (page: Paging) =>
	buildReport({
		title: 'Stok',
		columns: [
			{ header: 'Nama', value: (row: (typeof rows)[number]) => row.name },
			{ header: 'Saldo', value: (row) => row.qty, width: 10 },
			{ header: 'Keterangan', value: (row) => row.note }
		],
		rows,
		total: 5,
		paging: page,
		filters: [textFilter('Kode atau nama item', ''), { label: 'Lokasi', value: 'Gudang' }]
	});

describe('buildReport (D-81)', () => {
	it('memberi kolom No. yang sama dengan nomor baris di layar', () => {
		const result = report(paging());

		expect(result.headers).toEqual(['No.', 'Nama', 'Saldo', 'Keterangan']);
		expect(result.widths).toEqual([6, 20, 10, 20]);
		expect(result.rows).toEqual([
			[3, 'Kasa steril', 5, null],
			[4, 'Sarung tangan', 0, 'Habis']
		]);
		expect(result.pageText).toBe('2 dari 3');
	});

	it('urutan No. turun menghitung mundur, dan "Semua" ditulis sebagai semua baris', () => {
		const descending = report(
			paging({ sort: { by: SORT_BY.NUMBER, direction: SORT_DIRECTION.DESC } })
		);
		expect(descending.rows.map((row) => row[0])).toEqual([3, 2]);

		expect(report(paging({ page: 1, pageSize: ALL_ROWS })).pageText).toBe('Semua baris');
	});

	it('hanya menulis filter yang diisi', () => {
		expect(report(paging()).filters).toEqual([{ label: 'Lokasi', value: 'Gudang' }]);
	});
});

describe('filter laporan', () => {
	it('rentang tanggal ditulis dengan tanggal Indonesia, kosong berarti tanpa filter', () => {
		expect(rangeFilter('Tanggal', { from: null, until: null })).toBeNull();
		expect(rangeFilter('Tanggal', { from: '2026-12-01', until: null })).toEqual({
			label: 'Tanggal',
			value: '1 Des 2026 s.d. ...'
		});
	});

	it('status aktif memakai teks yang sama dengan di layar', () => {
		expect([activeText(true), activeText(false)]).toEqual(['Aktif', 'Nonaktif']);
	});
});
