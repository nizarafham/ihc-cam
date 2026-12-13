import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import * as audit from './audit.ts';
import { auditLogs } from './db/schema/index.ts';
import { withRollback } from './db/test/test-db.ts';

describe('audit log', () => {
	it('menyimpan pelaku, aksi, objek, before/after, dan waktu UTC', async () => {
		await withRollback(async (tx) => {
			const requestId = crypto.randomUUID();
			const before = Date.now();

			await audit.recordAudit(tx, {
				actorUserId: null,
				actorRole: 'SUPERADMIN',
				action: 'ACCESS_GRANTED',
				entityType: 'user',
				entityId: 'user-1',
				companyId: 'CMP-A',
				before: null,
				after: { role: 'CLINIC_STAFF' },
				requestId
			});

			const [row] = await tx.select().from(auditLogs).where(eq(auditLogs.requestId, requestId));
			expect(row).toMatchObject({
				actorRole: 'SUPERADMIN',
				action: 'ACCESS_GRANTED',
				entityId: 'user-1',
				companyId: 'CMP-A',
				after: { role: 'CLINIC_STAFF' }
			});
			expect(Math.abs((row?.createdAt.getTime() ?? 0) - before)).toBeLessThan(60_000);
		});
	});

	it('hanya menyediakan fungsi tulis, tanpa update atau delete (append-only)', () => {
		// auditActor hanya menyusun kolom pelaku, tidak menyentuh DB.
		expect(Object.keys(audit).sort()).toEqual(['auditActor', 'recordAudit', 'recordAudits']);
	});
});
