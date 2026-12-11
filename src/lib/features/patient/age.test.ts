import { describe, expect, it } from 'vitest';
import { ageInYears } from './age.ts';

describe('ageInYears', () => {
	it('bertambah tepat di hari ulang tahun', () => {
		expect(ageInYears('1990-05-12', '2026-05-11')).toBe(35);
		expect(ageInYears('1990-05-12', '2026-05-12')).toBe(36);
	});

	it('bayi yang lahir hari ini berumur 0', () => {
		expect(ageInYears('2026-12-11', '2026-12-11')).toBe(0);
	});
});
