import { describe, expect, it } from 'vitest';
import {
	ALL_ROWS,
	DEFAULT_SORT,
	ihcFilterSchema,
	isFiltered,
	listWindow,
	queryHref,
	readListQuery
} from './list-query.ts';

const read = (query: string) => readListQuery(new URLSearchParams(query));

describe('readListQuery', () => {
	it('memakai nilai bawaan untuk URL kosong dan nilai yang tidak valid', () => {
		const defaults = {
			paging: { page: 1, pageSize: 10, sort: DEFAULT_SORT },
			range: { from: null, until: null }
		};
		expect(read('')).toEqual(defaults);
		expect(read('halaman=0&tampil=7&arah=samping&dari=kemarin&sampai=')).toEqual(defaults);
	});

	it('membaca halaman, jumlah baris, urutan, dan rentang tanggal', () => {
		expect(
			read('halaman=3&tampil=20&urut=tanggal&arah=turun&dari=2026-12-01&sampai=2026-12-31')
		).toEqual({
			paging: { page: 3, pageSize: 20, sort: { by: 'tanggal', direction: 'turun' } },
			range: { from: '2026-12-01', until: '2026-12-31' }
		});
	});

	it('"Semua" diterima kecuali daftar yang mematikannya (D-81)', () => {
		const params = new URLSearchParams('tampil=semua');

		expect(readListQuery(params).paging.pageSize).toBe(ALL_ROWS);
		expect(readListQuery(params, undefined, { allowAll: false }).paging.pageSize).toBe(10);
	});
});

describe('ihcFilterSchema', () => {
	it('kosong berarti semua IHC', () => {
		expect([undefined, '', '  ', 'CMP-001'].map((value) => ihcFilterSchema.parse(value))).toEqual([
			null,
			null,
			null,
			'CMP-001'
		]);
	});
});

describe('listWindow', () => {
	it('melewati baris halaman sebelumnya', () => {
		expect(listWindow({ page: 3, pageSize: 15, sort: DEFAULT_SORT })).toEqual({
			sort: DEFAULT_SORT,
			limit: 15,
			offset: 30
		});
	});
});

describe('isFiltered', () => {
	it('tidak menghitung halaman dan urutan sebagai filter', () => {
		expect(isFiltered(new URLSearchParams('halaman=2&tampil=5&urut=no&arah=turun&cari='))).toBe(
			false
		);
		expect(isFiltered(new URLSearchParams('halaman=2&dari=2026-12-01'))).toBe(true);
	});
});

describe('queryHref', () => {
	it('mempertahankan parameter lain dan menghapus yang null', () => {
		const params = new URLSearchParams('cari=budi&halaman=4&status=');
		expect(queryHref(params, { urut: 'tanggal', halaman: null })).toBe('?cari=budi&urut=tanggal');
	});
});
