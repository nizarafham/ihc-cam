import {
	boolean,
	datetime,
	decimal,
	index,
	int,
	mysqlTable,
	varchar
} from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, foreignId, primaryId, updatedAt, userId } from './columns.ts';
import { ihcEncounters } from './encounter.ts';

// Tindakan tidak punya stok; BHP yang dipakai saat tindakan dicatat lewat pemberian obat/BHP (D-73).
export const procedures = mysqlTable(
	'procedures',
	{
		id: primaryId(),
		// Dibuat otomatis dari id saat tindakan ditambahkan lewat aplikasi.
		code: varchar({ length: 32 }).notNull().unique(),
		// Unik tanpa membedakan huruf besar-kecil (collation utf8mb4_0900_ai_ci).
		name: varchar({ length: 255 }).notNull().unique(),
		isActive: boolean().notNull().default(true),
		// NULL untuk baris dari seed (D-77).
		createdBy: userId().references(() => user.id),
		createdAt: createdAt(),
		updatedBy: userId().references(() => user.id),
		updatedAt: updatedAt()
	},
	(table) => [
		index('procedures_created_by_idx').on(table.createdBy),
		index('procedures_updated_by_idx').on(table.updatedBy)
	]
);

// Harga tindakan per perusahaan (D-73). Tidak pernah diubah: harga baru = baris baru.
// Harga 0 berarti tindakan itu gratis untuk perusahaan tersebut.
export const companyProcedurePrices = mysqlTable(
	'company_procedure_prices',
	{
		id: primaryId(),
		companyId: varchar({ length: 64 }).notNull(),
		procedureId: foreignId()
			.notNull()
			.references(() => procedures.id),
		unitPrice: decimal({ precision: 15, scale: 2 }).notNull(),
		createdBy: userId()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(table) => [
		index('company_procedure_prices_company_procedure_idx').on(table.companyId, table.procedureId),
		index('company_procedure_prices_procedure_idx').on(table.procedureId),
		index('company_procedure_prices_created_by_idx').on(table.createdBy)
	]
);

// Tindakan yang dilakukan di kunjungan. Pembatalan mengisi kolom cancelled_*; baris tidak dihapus.
export const encounterProcedures = mysqlTable(
	'encounter_procedures',
	{
		id: primaryId(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		procedureId: foreignId()
			.notNull()
			.references(() => procedures.id),
		qty: int({ unsigned: true }).notNull(),
		// Harga perusahaan per tindakan saat dicatat. NULL jika harganya belum diatur.
		unitPrice: decimal({ precision: 15, scale: 2 }),
		note: varchar({ length: 500 }),
		performedBy: userId()
			.notNull()
			.references(() => user.id),
		performedAt: createdAt(),
		cancelledBy: userId().references(() => user.id),
		cancelledAt: datetime({ fsp: 3 }),
		cancelReason: varchar({ length: 500 })
	},
	(table) => [
		index('encounter_procedures_encounter_idx').on(table.encounterId),
		index('encounter_procedures_procedure_idx').on(table.procedureId),
		index('encounter_procedures_performed_by_idx').on(table.performedBy),
		index('encounter_procedures_cancelled_by_idx').on(table.cancelledBy)
	]
);
