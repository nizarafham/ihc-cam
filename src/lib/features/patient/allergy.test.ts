import { describe, expect, it } from 'vitest';
import { allergyText, allergyWarning } from './allergy.ts';
import { ALLERGY_STATUS } from './constants.ts';
import { allergySchema } from './schema.ts';

const known = { allergyStatus: ALLERGY_STATUS.KNOWN, allergies: 'Amoxicillin' };
const none = { allergyStatus: ALLERGY_STATUS.NONE, allergies: null };
const unknown = { allergyStatus: ALLERGY_STATUS.UNKNOWN, allergies: null };

describe('alergi pasien (D-84)', () => {
	it('memperingatkan jika ada alergi atau belum ditanyakan', () => {
		expect(allergyWarning(known)).toBe('Pasien alergi: Amoxicillin.');
		expect(allergyWarning(unknown)).toBe('Alergi pasien belum ditanyakan.');
		expect(allergyWarning(none)).toBeNull();
	});

	it('teks asesmen lama tanpa status tetap terbaca', () => {
		expect(allergyText({ ...unknown, allergies: 'Udang' })).toBe('Udang');
		expect(allergyText(none)).toBe('Tidak ada alergi');
	});

	it('"ada alergi" wajib menyebut penyebabnya', () => {
		expect(allergySchema.safeParse({ ...known, allergies: ' ' }).success).toBe(false);
		expect(allergySchema.safeParse(known).success).toBe(true);
		expect(allergySchema.parse({})).toEqual({
			allergyStatus: ALLERGY_STATUS.UNKNOWN,
			allergies: ''
		});
	});
});
