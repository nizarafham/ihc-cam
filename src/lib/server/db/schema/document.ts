import { date, int, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { primaryId } from './columns.ts';

// Nomor urut terakhir per jenis dokumen, ID perusahaan (atau kode gudang), dan tanggal (D-79, D-80).
export const documentCounters = mysqlTable(
	'document_counters',
	{
		id: primaryId(),
		prefix: varchar({ length: 8 }).notNull(),
		code: varchar({ length: 64 }).notNull(),
		day: date({ mode: 'string' }).notNull(),
		lastSequence: int().notNull()
	},
	(table) => [
		uniqueIndex('document_counters_prefix_code_day_uq').on(table.prefix, table.code, table.day)
	]
);
