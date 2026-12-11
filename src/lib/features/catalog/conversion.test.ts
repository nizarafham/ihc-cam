import { describe, expect, it } from 'vitest';
import { toBaseQty } from './conversion.ts';

describe('toBaseQty', () => {
	it('mengubah 2 box isi 100 menjadi 200 tablet (AC-INV-06)', () => {
		expect(toBaseQty(2, 100)).toBe(200);
	});

	it('menolak jumlah pecahan dan faktor di bawah 1', () => {
		expect(() => toBaseQty(1.5, 10)).toThrow();
		expect(() => toBaseQty(2, 0)).toThrow();
	});
});
