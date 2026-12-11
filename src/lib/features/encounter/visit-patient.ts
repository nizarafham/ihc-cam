// Pasien yang bisa dipilih untuk memulai kunjungan.
export type VisitPatient = {
	id: number;
	name: string;
	employeeNumber: string | null;
	birthDate: string;
	department: string | null;
	clinicName: string;
	followUp?: { id: number; dueOn: string } | null;
};
