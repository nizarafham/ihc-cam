import { and, gte, lt, lte, type AnyColumn, type SQL } from 'drizzle-orm';
import { addDays, startOfDayInJakarta } from '#lib/dates.ts';
import type { DateRange } from '#lib/list-query.ts';

// Kolom waktu (datetime UTC) yang jatuh di rentang tanggal Jakarta.
export function timeInRange(column: AnyColumn, { from, until }: DateRange): SQL | undefined {
	return and(
		from ? gte(column, startOfDayInJakarta(from)) : undefined,
		until ? lt(column, startOfDayInJakarta(addDays(until, 1))) : undefined
	);
}

// Kolom tanggal kalender (YYYY-MM-DD).
export function dateInRange(column: AnyColumn, { from, until }: DateRange): SQL | undefined {
	return and(from ? gte(column, from) : undefined, until ? lte(column, until) : undefined);
}
