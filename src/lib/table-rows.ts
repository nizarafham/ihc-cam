import { SORT_BY, SORT_DIRECTION, type Paging, type Sort } from './list-query.ts';

const isReversed = (sort: Sort) =>
	sort.by === SORT_BY.NUMBER && sort.direction === SORT_DIRECTION.DESC;

// Nomor baris di daftar berpaginasi. Urutan No. turun menghitung mundur dari baris terakhir.
export function rowNumber(index: number, total: number, { page, pageSize, sort }: Paging): number {
	const position = (page - 1) * pageSize + index;
	return isReversed(sort) ? total - position : position + 1;
}

// Baris tabel tanpa paginasi, diurutkan di browser. `index` adalah posisi asal di array,
// supaya isian form tetap mengubah baris yang benar.
export function numberRows<T>(
	rows: readonly T[],
	sort: Sort,
	dateOf?: (row: T) => string | null
): { row: T; index: number; no: number }[] {
	const entries = rows.map((row, index) => ({ row, index }));
	// Baris tanpa tanggal selalu di akhir urutan naik.
	const keyOf = (row: T) => dateOf?.(row) ?? '9999-12-31';
	if (sort.by === SORT_BY.DATE) {
		entries.sort((a, b) => keyOf(a.row).localeCompare(keyOf(b.row)));
	}
	if (sort.direction === SORT_DIRECTION.DESC) entries.reverse();
	return entries.map((entry, position) => ({
		...entry,
		no: isReversed(sort) ? rows.length - position : position + 1
	}));
}
