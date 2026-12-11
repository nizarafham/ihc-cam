import { describe, expect, it } from 'vitest';
import { centsToDecimal, toCents } from './money.ts';

describe('toCents', () => {
	it('membulatkan ke sen tanpa galat float', () => {
		expect(toCents(0.1 + 0.2)).toBe(30);
		expect(toCents('12500.50')).toBe(1250050);
	});

	it('menolak nominal minus', () => {
		expect(() => toCents(-1)).toThrow();
	});
});

describe('centsToDecimal', () => {
	it('menulis dua digit sen', () => {
		expect(centsToDecimal(1250005)).toBe('12500.05');
		expect(centsToDecimal(0)).toBe('0.00');
	});
});
