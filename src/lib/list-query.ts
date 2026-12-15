import { z } from 'zod';
import { isoDate } from './dates.ts';

// Parameter URL yang sama di semua daftar.
export const LIST_PARAM = {
	PAGE: 'halaman',
	PAGE_SIZE: 'tampil',
	SORT: 'urut',
	DIRECTION: 'arah',
	FROM: 'dari',
	UNTIL: 'sampai',
	SEARCH: 'cari'
} as const;

export const PAGE_SIZES: readonly number[] = [5, 10, 15, 20];
const DEFAULT_PAGE_SIZE = 10;
// Pilihan "Semua" di jumlah baris, supaya laporan bisa memuat seluruh hasil filter (D-81).
// Daftar yang tidak boleh diminta utuh mematikannya lewat `allowAll: false`: audit log karena
// isinya terus bertambah, dan daftar karyawan karena API medicalcitra paling banyak 100 baris.
export const PAGE_SIZE_ALL = 'semua';
export const ALL_ROWS = Number.MAX_SAFE_INTEGER;

// Filter IHC di daftar lintas IHC. Nilainya ID perusahaan; kosong berarti semua IHC.
export const IHC_PARAM = 'ihc';
export const ihcFilterSchema = z
	.string()
	.trim()
	.max(64)
	.optional()
	.transform((value) => value || null)
	.catch(null);

export const SORT_DIRECTION = { ASC: 'naik', DESC: 'turun' } as const;
export type SortDirection = (typeof SORT_DIRECTION)[keyof typeof SORT_DIRECTION];

// Pilihan urutan di URL. `no` adalah urutan bawaan daftar; turun berarti kebalikannya.
export const SORT_BY = { NUMBER: 'no', DATE: 'tanggal', END_DATE: 'selesai' } as const;

export type Sort = { by: string; direction: SortDirection };
export type Paging = { page: number; pageSize: number; sort: Sort };
// Tanggal YYYY-MM-DD di Asia/Jakarta, kedua ujung termasuk.
export type DateRange = { from: string | null; until: string | null };
export type ListQuery = { paging: Paging; range: DateRange };
// URLSearchParams biasa maupun versi baca-saja dari page.url.
type QueryParams = Iterable<[string, string]>;
export type ListWindow = { sort: Sort; limit: number; offset: number };

export const DEFAULT_SORT: Sort = { by: SORT_BY.NUMBER, direction: SORT_DIRECTION.ASC };

const listParamSchema = z.object({
	[LIST_PARAM.PAGE]: z.coerce.number().int().min(1).catch(1),
	[LIST_PARAM.PAGE_SIZE]: z.coerce
		.number()
		.refine((value) => PAGE_SIZES.includes(value))
		.catch(DEFAULT_PAGE_SIZE),
	[LIST_PARAM.SORT]: z.string().catch(DEFAULT_SORT.by),
	[LIST_PARAM.DIRECTION]: z.enum(SORT_DIRECTION).catch(DEFAULT_SORT.direction),
	[LIST_PARAM.FROM]: isoDate.nullable().catch(null),
	[LIST_PARAM.UNTIL]: isoDate.nullable().catch(null)
});

// Halaman dengan lebih dari satu daftar memberi awalan pada parameter tiap daftar, misalnya `harga.halaman`.
export function listParam(name: string, prefix?: string): string {
	return prefix ? `${prefix}.${name}` : name;
}

function ownParams(params: QueryParams, prefix: string): [string, string][] {
	const start = listParam('', prefix);
	return [...params]
		.filter(([name]) => name.startsWith(start))
		.map(([name, value]) => [name.slice(start.length), value]);
}

const searchSchema = z.object({
	[LIST_PARAM.SEARCH]: z.string().trim().max(100).default('').catch('')
});

// Kata pencarian daftar berawalan; daftar biasa membaca `cari` lewat schema fiturnya.
export function readSearch(params: QueryParams, prefix: string): string {
	return searchSchema.parse(Object.fromEntries(ownParams(params, prefix))).cari;
}

// Untuk halaman yang memuat lebih dari satu daftar dengan pencarian, dipakai juga laporannya (D-81).
export function readSearchListQuery(params: QueryParams, prefix: string) {
	return { search: readSearch(params, prefix), ...readListQuery(params, prefix) };
}

// Nilai yang tidak valid diganti nilai bawaan, jadi tidak pernah gagal.
export function readListQuery(
	params: QueryParams,
	prefix?: string,
	{ allowAll = true }: { allowAll?: boolean } = {}
): ListQuery {
	const raw = Object.fromEntries(prefix ? ownParams(params, prefix) : params);
	const query = listParamSchema.parse(raw);
	const showAll = allowAll && raw[LIST_PARAM.PAGE_SIZE] === PAGE_SIZE_ALL;
	return {
		paging: {
			page: query.halaman,
			pageSize: showAll ? ALL_ROWS : query.tampil,
			sort: { by: query.urut, direction: query.arah }
		},
		range: { from: query.dari, until: query.sampai }
	};
}

export function listWindow({ page, pageSize, sort }: Paging): ListWindow {
	return { sort, limit: pageSize, offset: (page - 1) * pageSize };
}

const VIEW_PARAMS: readonly string[] = [
	LIST_PARAM.PAGE,
	LIST_PARAM.PAGE_SIZE,
	LIST_PARAM.SORT,
	LIST_PARAM.DIRECTION
];

export function isFiltered(params: QueryParams): boolean {
	return [...params].some(([name, value]) => value !== '' && !VIEW_PARAMS.includes(name));
}

// Parameter lain di URL tetap dibawa. Nilai null menghapus parameternya.
export function queryHref(params: QueryParams, changes: Record<string, string | null>): string {
	const next = { ...Object.fromEntries(params), ...changes };
	const kept = Object.entries(next).filter((entry): entry is [string, string] => Boolean(entry[1]));
	return `?${new URLSearchParams(kept)}`;
}
