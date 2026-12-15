import { describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { ROLE } from '#lib/features/account/constants.ts';
import { auditLogs } from '#lib/server/db/schema/index.ts';
import { insertTestActor } from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import { listMcuSummaries } from './mcu-summary.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

vi.mock('#lib/integrations/medicalcitra/index.server.ts', async () => {
	const { createClientForMode } = await import('#lib/integrations/medicalcitra/mode.server.ts');
	return {
		ringkasanClient: createClientForMode({ mode: 'mock', apiUrl: undefined, apiKey: undefined })
	};
});

const BUDI = {
	patientId: 1,
	companyId: 'CMP-001',
	employeeNumber: 'EMP-0012',
	birthDate: '1990-05-12'
};

describe('listMcuSummaries', () => {
	it('menampilkan ringkasan terbaru lebih dulu dan mencatat aksesnya (AC-21)', async () => {
		await withRollback(async (tx) => {
			const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
			const { bmi, summaries } = await listMcuSummaries(nurse, BUDI);
			expect(summaries.map((row) => row.mcuDate)).toEqual(['2026-03-12', '2025-03-10']);
			expect(bmi).toEqual({ score: 23.88, category: 'Overweight' });
			const logs = await tx
				.select({ action: auditLogs.action })
				.from(auditLogs)
				.where(eq(auditLogs.actorUserId, nurse.userId));
			expect(logs).toEqual([{ action: 'MCU_SUMMARY_VIEWED' }]);
		});
	});

	it('kosong jika tanggal lahir beda, NIK kosong, API gangguan, atau bukan role klinis', async () => {
		await withRollback(async (tx) => {
			const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
			const superadmin = await insertTestActor(tx, ROLE.SUPERADMIN);
			const broken = { ...BUDI, employeeNumber: 'EMP-0500', birthDate: '1985-07-07' };
			const empty = { bmi: null, summaries: [] };
			expect(await listMcuSummaries(nurse, { ...BUDI, birthDate: '1990-05-13' })).toEqual(empty);
			expect(await listMcuSummaries(nurse, { ...BUDI, employeeNumber: null })).toEqual(empty);
			expect(await listMcuSummaries(nurse, broken)).toEqual(empty);
			expect(await listMcuSummaries(superadmin, BUDI)).toEqual(empty);
		});
	});

	it('MCU dari perusahaan sebelumnya ikut tampil (D-39, D-69)', async () => {
		await withRollback(async (tx) => {
			const ahmad = { ...BUDI, employeeNumber: 'A1', birthDate: '1988-01-20' };
			const staff = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-001');
			expect((await listMcuSummaries(staff, ahmad)).summaries).toHaveLength(2);
		});
	});
});
