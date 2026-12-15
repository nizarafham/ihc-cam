import { describe, expect, it } from 'vitest';
import type { EmployeeSummary } from '#lib/integrations/medicalcitra/types.ts';
import { matchEmployee } from './mcu-match.ts';

function employee(registrationId: string, companyEmployeeNumber: string, birthDate: string | null) {
	return {
		registrationId,
		name: 'KARYAWAN',
		companyEmployeeNumber,
		birthDate,
		sex: null,
		department: null,
		latestMcu: null
	} satisfies EmployeeSummary;
}

const PATIENT = { employeeNumber: '7', birthDate: '1992-08-17' };

describe('matchEmployee (D-59)', () => {
	it('cocok jika NIK dan tanggal lahir sama persis', () => {
		const found = matchEmployee(
			[employee('4001', '17', '1992-08-17'), employee('4002', '7', '1992-08-17')],
			PATIENT
		);
		expect(found?.registrationId).toBe('4002');
	});

	it('NIK sama tetapi tanggal lahir beda tidak dianggap orang yang sama', () => {
		expect(matchEmployee([employee('4001', '7', '1990-01-01')], PATIENT)).toBeNull();
		expect(matchEmployee([employee('4001', '7', null)], PATIENT)).toBeNull();
	});

	it('lebih dari satu yang cocok dianggap tidak cocok', () => {
		const twins = [employee('4001', '7', '1992-08-17'), employee('4002', '7', '1992-08-17')];
		expect(matchEmployee(twins, PATIENT)).toBeNull();
	});
});
