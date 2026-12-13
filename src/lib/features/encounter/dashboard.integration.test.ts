import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { addDays, todayInJakarta } from '#lib/dates.ts';
import { ROLE } from '#lib/features/account/constants.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import { followUpRecords, ihcEncounters } from '#lib/server/db/schema/index.ts';
import {
	insertTestActor,
	insertTestClinic,
	testDocumentNumber
} from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import { ENCOUNTER_STATUS, FOLLOW_UP_STATUS } from './constants.ts';
import { countClinicWork } from './dashboard.server.ts';
import { registerAndStartVisit } from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const COMPANY = 'CMP-DSH';

describe('beranda klinik (D-76)', () => {
	it('menghitung kunjungan berjalan, menunggu dokter, dan kontrol jatuh tempo di klinik sendiri', async () => {
		await withRollback(async (tx) => {
			const { clinicId } = await insertTestClinic(tx, COMPANY);
			const other = await insertTestClinic(tx, 'CMP-DSH-LAIN');
			const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, COMPANY);
			const admin = await insertTestActor(tx, ROLE.IHC_ADMIN, COMPANY);
			await registerAndStartVisit(
				nurse,
				patientSchema.parse({
					companyId: COMPANY,
					name: 'PASIEN BERANDA',
					birthDate: '1990-01-15',
					sex: 'FEMALE'
				}),
				context
			);
			const [first] = await tx
				.select({ patientId: ihcEncounters.patientId })
				.from(ihcEncounters)
				.where(eq(ihcEncounters.companyId, COMPANY));
			if (!first) throw new Error('Kunjungan tidak terbentuk');

			const visit = (companyId: string, status: string, atClinic: number) => ({
				number: testDocumentNumber(),
				patientId: first.patientId,
				clinicId: atClinic,
				companyId,
				status,
				checkedInBy: nurse.userId
			});
			const ids = await tx
				.insert(ihcEncounters)
				.values([
					visit(COMPANY, ENCOUNTER_STATUS.WAITING_DOCTOR, clinicId),
					visit(COMPANY, ENCOUNTER_STATUS.FINISHED, clinicId),
					visit(COMPANY, ENCOUNTER_STATUS.FINISHED, clinicId),
					visit(COMPANY, ENCOUNTER_STATUS.FINISHED, clinicId),
					visit('CMP-DSH-LAIN', ENCOUNTER_STATUS.WAITING_DOCTOR, other.clinicId)
				])
				.$returningId();
			const today = todayInJakarta();
			const followUp = (index: number, dueOn: string, status: string) => {
				const encounterId = ids[index]?.id;
				if (encounterId === undefined) throw new Error('Kunjungan tidak terbentuk');
				return { encounterId, dueOn, status };
			};
			await tx
				.insert(followUpRecords)
				.values([
					followUp(1, addDays(today, -1), FOLLOW_UP_STATUS.SCHEDULED),
					followUp(2, addDays(today, 1), FOLLOW_UP_STATUS.SCHEDULED),
					followUp(3, addDays(today, -1), FOLLOW_UP_STATUS.DONE)
				]);

			const expected = { activeVisits: 2, waitingDoctor: 1, followUpsDue: 1 };
			expect(await countClinicWork(nurse)).toEqual(expected);
			expect(await countClinicWork(admin)).toEqual(expected);
		});
	});
});
