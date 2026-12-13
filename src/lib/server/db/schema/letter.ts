import { datetime, index, json, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { user } from './auth.ts';
import { createdAt, documentNumber, foreignId, primaryId, userId } from './columns.ts';
import { ihcEncounters } from './encounter.ts';

// Surat sakit dan surat rujukan (D-66). content menyimpan semua isi yang dicetak saat surat dibuat,
// jadi perubahan biodata tidak mengubah surat lama.
export const encounterLetters = mysqlTable(
	'encounter_letters',
	{
		id: primaryId(),
		number: documentNumber(),
		encounterId: foreignId()
			.notNull()
			.references(() => ihcEncounters.id),
		type: varchar({ length: 32 }).notNull(),
		content: json().notNull(),
		issuedBy: userId()
			.notNull()
			.references(() => user.id),
		issuedAt: createdAt(),
		voidedBy: userId().references(() => user.id),
		voidedAt: datetime({ fsp: 3 }),
		voidReason: varchar({ length: 500 })
	},
	(table) => [
		index('encounter_letters_encounter_idx').on(table.encounterId),
		index('encounter_letters_issued_by_idx').on(table.issuedBy),
		index('encounter_letters_voided_by_idx').on(table.voidedBy)
	]
);
