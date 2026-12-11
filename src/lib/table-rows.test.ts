import { describe, expect, it } from 'vitest';
import { DEFAULT_SORT, type Sort } from './list-query.ts';
import { numberRows, rowNumber } from './table-rows.ts';

const DESCENDING: Sort = { by: 'no', direction: 'turun' };

describe('rowNumber', () => {
	it('melanjutkan nomor dari halaman sebelumnya', () => {
		expect(rowNumber(0, 25, { page: 2, pageSize: 10, sort: DEFAULT_SORT })).toBe(11);
	});

	it('menghitung mundur saat No. diurutkan turun', () => {
		expect(rowNumber(0, 25, { page: 1, pageSize: 10, sort: DESCENDING })).toBe(25);
		expect(rowNumber(4, 25, { page: 3, pageSize: 10, sort: DESCENDING })).toBe(1);
	});
});

describe('numberRows', () => {
	const rows = [
		{ id: 'a', on: '2027-05-01' },
		{ id: 'b', on: null },
		{ id: 'c', on: '2026-01-01' }
	];
	const summary = (sort: Sort) =>
		numberRows(rows, sort, (row) => row.on).map(({ row, index, no }) => [no, row.id, index]);

	it('urutan turun membalik baris beserta nomornya', () => {
		expect(summary(DEFAULT_SORT)).toEqual([
			[1, 'a', 0],
			[2, 'b', 1],
			[3, 'c', 2]
		]);
		expect(summary(DESCENDING)).toEqual([
			[3, 'c', 2],
			[2, 'b', 1],
			[1, 'a', 0]
		]);
	});

	it('urutan tanggal menaruh baris tanpa tanggal di akhir dan menjaga posisi asal', () => {
		expect(summary({ by: 'tanggal', direction: 'naik' })).toEqual([
			[1, 'c', 2],
			[2, 'a', 0],
			[3, 'b', 1]
		]);
	});
});
