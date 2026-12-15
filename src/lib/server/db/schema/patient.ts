import { date, index, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, foreignId, primaryId, updatedAt, userId } from './columns.ts';

// Data pasien milik IHC, satu baris per orang (D-59, D-70). Tidak merujuk pasien medicalcitra.
// company_id, employee_number, department, job_title, dan work_location adalah pekerjaan saat ini;
// berubah saat pindah perusahaan.
// employee_number adalah NIK dari perusahaan; boleh NULL untuk tamu dan kontraktor.
export const patients = mysqlTable(
	'patients',
	{
		id: primaryId(),
		companyId: varchar({ length: 64 }).notNull(),
		employeeNumber: varchar({ length: 64 }),
		name: varchar({ length: 255 }).notNull(),
		birthDate: date({ mode: 'string' }).notNull(),
		sex: varchar({ length: 16 }).notNull(),
		department: varchar({ length: 255 }),
		jobTitle: varchar({ length: 255 }),
		workLocation: varchar({ length: 255 }),
		email: varchar({ length: 255 }),
		phone: varchar({ length: 32 }),
		address: varchar({ length: 500 }),
		// Melekat di pasien supaya terlihat di setiap kunjungan (D-84). allergies hanya terisi jika KNOWN.
		allergyStatus: varchar({ length: 32 }).notNull().default('UNKNOWN'),
		allergies: varchar({ length: 500 }),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		uniqueIndex('patients_company_employee_uq').on(table.companyId, table.employeeNumber),
		index('patients_company_name_idx').on(table.companyId, table.name),
		// Mencari orang yang sama di perusahaan lain saat pendaftaran (D-70).
		index('patients_name_birth_date_idx').on(table.name, table.birthDate),
		index('patients_created_by_idx').on(table.createdBy),
		index('patients_updated_by_idx').on(table.updatedBy)
	]
);

// Append-only: setiap pindah perusahaan beserta pekerjaan lama dan baru (D-70).
export const patientTransfers = mysqlTable(
	'patient_transfers',
	{
		id: primaryId(),
		patientId: foreignId()
			.notNull()
			.references(() => patients.id),
		fromCompanyId: varchar({ length: 64 }).notNull(),
		fromEmployeeNumber: varchar({ length: 64 }),
		fromDepartment: varchar({ length: 255 }),
		fromJobTitle: varchar({ length: 255 }),
		fromWorkLocation: varchar({ length: 255 }),
		toCompanyId: varchar({ length: 64 }).notNull(),
		toEmployeeNumber: varchar({ length: 64 }),
		toDepartment: varchar({ length: 255 }),
		toJobTitle: varchar({ length: 255 }),
		toWorkLocation: varchar({ length: 255 }),
		transferredBy: userId()
			.notNull()
			.references(() => user.id),
		transferredAt: createdAt()
	},
	(table) => [
		index('patient_transfers_patient_idx').on(table.patientId),
		index('patient_transfers_transferred_by_idx').on(table.transferredBy)
	]
);
