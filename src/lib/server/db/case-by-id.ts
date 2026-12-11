import { sql } from 'drizzle-orm';
import type { AnyMySqlColumn } from 'drizzle-orm/mysql-core';

// Nilai berbeda per baris dalam satu UPDATE: CASE id WHEN ... THEN ... END.
// Dipakai bersama `WHERE id IN (...)` supaya jumlah query tetap berapa pun banyak barisnya.
export function caseById(idColumn: AnyMySqlColumn, rows: { id: number; qty: number }[]) {
	return sql`case ${idColumn} ${sql.join(
		rows.map((row) => sql`when ${row.id} then ${row.qty}`),
		sql` `
	)} end`;
}
