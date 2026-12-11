import { describe, expect, it } from 'vitest';
import { lastPage, pageNumbers } from './page-numbers.ts';

describe('lastPage', () => {
	it('minimal satu halaman', () => {
		expect(lastPage(0, 10)).toBe(1);
		expect(lastPage(10, 10)).toBe(1);
		expect(lastPage(11, 10)).toBe(2);
	});
});

describe('pageNumbers', () => {
	it.each([
		[1, 1, [1]],
		[1, 4, [1, 2, 3, 4]],
		[1, 9, [1, 2, 3, null, 9]],
		[5, 9, [1, null, 4, 5, 6, null, 9]],
		[9, 9, [1, null, 7, 8, 9]],
		// Satu nomor yang terlewat ditulis saja, karena lebarnya sama dengan titik-titik.
		[4, 9, [1, 2, 3, 4, 5, null, 9]]
	])('halaman %i dari %i', (current, last, expected) => {
		expect(pageNumbers(current, last)).toEqual(expected);
	});
});
