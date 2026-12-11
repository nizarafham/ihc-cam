import { describe, expect, it } from 'vitest';
import { ROLE } from './constants.ts';
import { accessSchema } from './schema.ts';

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
