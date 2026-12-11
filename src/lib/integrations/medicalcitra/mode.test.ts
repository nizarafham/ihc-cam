import { describe, expect, it } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { createClientForMode } from './mode.server.ts';

describe('createClientForMode', () => {
	it('mode mock memakai data dummy', async () => {
		const client = createClientForMode({ mode: 'mock', apiUrl: undefined, apiKey: undefined });

		const { data } = await client.listEmployees(
			{ userId: 'u', role: ROLE.PIC, companyId: 'CMP-001' },
			{ search: 'BUDI' }
		);

		expect(data.items[0]?.patientId).toBe('PAT-000101');
	});

	it('mode live tanpa URL atau kunci gagal saat dibuat', () => {
		expect(() => createClientForMode({ mode: 'live', apiUrl: undefined, apiKey: 'kunci' })).toThrow(
			/MEDICALCITRA_API_URL/
		);
		expect(() =>
			createClientForMode({ mode: 'live', apiUrl: 'https://contoh.test', apiKey: undefined })
		).toThrow(/MEDICALCITRA_API_KEY/);
	});
});
