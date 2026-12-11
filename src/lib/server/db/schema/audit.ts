import { bigint, datetime, index, json, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';

// Append-only. Tidak ada fungsi update atau delete untuk tabel ini (BR-022).
export const auditLogs = mysqlTable(
	'audit_logs',
	{
		id: bigint({ mode: 'number', unsigned: true }).autoincrement().primaryKey(),
		actorUserId: varchar({ length: 36 }),
		actorRole: varchar({ length: 32 }),
		action: varchar({ length: 64 }).notNull(),
		entityType: varchar({ length: 64 }).notNull(),
		entityId: varchar({ length: 64 }),
		companyId: varchar({ length: 64 }),
		patientId: varchar({ length: 64 }),
		before: json(),
		after: json(),
		reason: text(),
		requestId: varchar({ length: 64 }),
		createdAt: datetime({ fsp: 3 })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [
		index('audit_logs_entity_idx').on(table.entityType, table.entityId),
		index('audit_logs_actor_idx').on(table.actorUserId),
		index('audit_logs_company_idx').on(table.companyId),
		index('audit_logs_patient_idx').on(table.patientId),
		index('audit_logs_created_at_idx').on(table.createdAt)
	]
);
