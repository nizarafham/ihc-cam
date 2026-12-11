import { asc, desc, type AnyColumn, type SQL } from 'drizzle-orm';
import { SORT_DIRECTION, type Sort } from '#lib/list-query.ts';

type OrderTerm = readonly [column: AnyColumn | SQL, direction: typeof asc | typeof desc];

// Urutan naik untuk setiap pilihan di URL. `no` adalah urutan bawaan daftar.
export type SortOptions = { no: OrderTerm[] } & Record<string, OrderTerm[]>;

// Urutan turun membalik semua kolom, jadi nomor baris tetap menunjuk data yang sama.
export function sortOrder(options: SortOptions, sort: Sort): SQL[] {
	const terms = (Object.hasOwn(options, sort.by) && options[sort.by]) || options.no;
	return terms.map(([column, direction]) => {
		if (sort.direction === SORT_DIRECTION.ASC) return direction(column);
		return direction === asc ? desc(column) : asc(column);
	});
}
