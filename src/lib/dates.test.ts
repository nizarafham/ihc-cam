import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, startOfDayInJakarta, todayInJakarta } from './dates.ts';

describe('tanggal kalender', () => {
	it('hari di Jakarta berganti pukul 17.00 UTC', () => {
		expect(todayInJakarta(new Date('2026-12-11T16:59:59Z'))).toBe('2026-12-11');
		expect(todayInJakarta(new Date('2026-12-11T17:00:00Z'))).toBe('2026-12-12');
		expect(startOfDayInJakarta('2026-12-12').toISOString()).toBe('2026-12-11T17:00:00.000Z');
	});

	it('menjumlah dan menghitung hari melewati akhir bulan dan tahun kabisat', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
		expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
	});
});
