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

describe('clinicSchema kode perusahaan (D-79)', () => {
	const clinic = { companyId: 'CMP-009', companyName: 'PT UJI', name: 'Klinik Uji' };

	it('disimpan dalam huruf besar', () => {
		const result = clinicSchema.safeParse({ ...clinic, code: ' cmp9 ' });

		expect(result.data?.code).toBe('CMP9');
	});

	it('menolak spasi, tanda baca, dan kode gudang', () => {
		const codes = ['CMP 9', 'CMP-9', 'X', 'CAM'];

		expect(codes.map((code) => clinicSchema.safeParse({ ...clinic, code }).success)).toEqual([
			false,
			false,
			false,
			false
		]);
	});
});
