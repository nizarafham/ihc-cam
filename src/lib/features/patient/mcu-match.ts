import type { EmployeeSummary } from '#lib/integrations/medicalcitra/types.ts';

// Hanya dianggap orang yang sama jika tepat satu karyawan dengan NIK dan tanggal lahir yang sama (D-59).
// Salah orang lebih berbahaya daripada ringkasan yang tidak tampil.
export function matchEmployee(
	employees: readonly EmployeeSummary[],
	patient: { employeeNumber: string; birthDate: string }
): EmployeeSummary | null {
	const matches = employees.filter(
		(employee) =>
			employee.companyEmployeeNumber === patient.employeeNumber &&
			employee.birthDate === patient.birthDate
	);
	return matches.length === 1 ? (matches[0] ?? null) : null;
}
