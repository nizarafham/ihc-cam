import { describe, expect, it } from 'vitest';
import { ROLE } from './constants.ts';
import { accessSchema, clinicSchema } from './schema.ts';

describe('accessSchema', () => {
	it('role berscope perusahaan wajib memilih perusahaan', () => {
		const result = accessSchema.safeParse({ role: ROLE.CLINIC_STAFF, companyId: '' });

		expect(result.success).toBe(false);
	});

	it('role global tidak butuh perusahaan', () => {
		const result = accessSchema.safeParse({ role: ROLE.CAM_PHARMACIST });

		expect(result.success).toBe(true);
	});
});

describe('clinicSchema ID perusahaan (D-80)', () => {
	const clinic = { companyName: 'PT UJI', name: 'IHC Uji' };

	it('menerima ID dengan tanda hubung, karena ID ini dipakai di nomor dokumen', () => {
		const result = clinicSchema.safeParse({ ...clinic, companyId: ' CMP-009 ' });

		expect(result.data?.companyId).toBe('CMP-009');
	});

	it('menolak spasi dan garis miring, karena nomor dokumen dipakai di URL', () => {
		const ids = ['CMP 9', 'CMP/9'];

		expect(
			ids.map((companyId) => clinicSchema.safeParse({ ...clinic, companyId }).success)
		).toEqual([false, false]);
	});
});
