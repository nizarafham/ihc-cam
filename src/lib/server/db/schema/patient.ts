import { date, index, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, primaryId, userId } from './columns.ts';

// Data pasien milik IHC, satu baris per orang per perusahaan (D-59). Tidak merujuk pasien medicalcitra.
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
		email: varchar({ length: 255 }),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		uniqueIndex('patients_company_employee_uq').on(table.companyId, table.employeeNumber),
		index('patients_company_name_idx').on(table.companyId, table.name),
		index('patients_created_by_idx').on(table.createdBy)
	]
);
