import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '#lib/features/account/constants.ts';
import { ENCOUNTER_STATUS, OUTCOME } from '#lib/features/encounter/constants.ts';
import { registerAndStartVisit } from '#lib/features/encounter/service.server.ts';
import { finishEncounter, moveEncounter } from '#lib/features/encounter/status.server.ts';
import { patientSchema } from '#lib/features/patient/schema.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { encounterProcedures, ihcEncounters, procedures } from '#lib/server/db/schema/index.ts';
import { insertTestActor, insertTestClinic, TEST_LIST } from '#lib/server/db/test/fixtures.ts';
import { countQueries, withRollback } from '#lib/server/db/test/test-db.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import {
	cancelEncounterProcedure,
	listEncounterProcedures,
	performProcedure
} from './encounter-procedure.server.ts';
import { listProcedurePrices, setProcedurePrice } from './price.server.ts';
import * as repository from './repository.server.ts';
import {
	createProcedure,
	listProcedureOptions,
	listProcedurePage,
	setProcedureActive,
	updateProcedure
} from './service.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const COMPANY_A = 'CMP-TND-A';
const COMPANY_B = 'CMP-TND-B';

const uniqueSuffix = () => crypto.randomUUID().slice(0, 8);

// Nama tindakan unik, jadi setiap baris test diberi akhiran acak.
async function insertProcedure(tx: Tx, name = 'Jahit luka') {
	return repository.insertProcedure(
		tx,
		{ code: `TND-${uniqueSuffix()}`, name: `${name} ${uniqueSuffix()}` },
		null
	);
}

async function findProcedure(tx: Tx, code: string) {
	const [row] = await tx
		.select({
			id: procedures.id,
			code: procedures.code,
			name: procedures.name,
			createdBy: procedures.createdBy,
			updatedBy: procedures.updatedBy,
			updatedAt: procedures.updatedAt
		})
		.from(procedures)
		.where(eq(procedures.code, code));
	if (!row) throw new Error('Tindakan tidak tersimpan');
	return row;
}

async function priceRowsOf(actor: Actor, procedureId: number) {
	const prices = await listProcedurePrices(actor, procedureId);
	return prices
		.filter((price) => price.companyId.startsWith('CMP-TND'))
		.map(({ companyId, unitPriceCents }) => ({ companyId, unitPriceCents }));
}

describe('master tindakan (D-73)', () => {
	it('kode dibuat dari id: TND- dan minimal 3 digit', async () => {
		await withRollback(async (tx) => {
			const actor = await insertTestActor(tx, ROLE.CAM_PHARMACIST);
			const { code } = await createProcedure(
				actor,
				{ name: `Nebulizer ${uniqueSuffix()}` },
				context
			);
			const created = await findProcedure(tx, code);
			expect(code).toBe(`TND-${String(created.id).padStart(3, '0')}`);
		});
	});

	it('nama tidak boleh sama, juga jika beda huruf besar-kecil atau saat diubah', async () => {
		await withRollback(async (tx) => {
			const actor = await insertTestActor(tx, ROLE.CAM_PHARMACIST);
			const name = `Nebulizer ${uniqueSuffix()}`;
			await createProcedure(actor, { name }, context);
			const duplicate = createProcedure(actor, { name: name.toUpperCase() }, context);
			await expect(duplicate).rejects.toThrow(new ConflictError('Nama tindakan sudah ada.'));

			const { code } = await createProcedure(actor, { name: `Lain ${uniqueSuffix()}` }, context);
			const other = await findProcedure(tx, code);
			await expect(updateProcedure(actor, other.id, { name }, context)).rejects.toThrow(
				new ConflictError('Nama tindakan sudah ada.')
			);
		});
	});

	it('tindakan nonaktif tidak bisa dipilih', async () => {
		await withRollback(async (tx) => {
			const actor = await insertTestActor(tx, ROLE.CAM_PHARMACIST);
			const { code } = await createProcedure(
				actor,
				{ name: `Nebulizer ${uniqueSuffix()}` },
				context
			);
			const created = await findProcedure(tx, code);
			await setProcedureActive(actor, created.id, false, context);
			const options = await listProcedureOptions();
			expect(options.some((option) => option.id === created.id)).toBe(false);
		});
	});

	it('mencatat pembuat dan pengubah terakhir tindakan (D-77)', async () => {
		await withRollback(async (tx) => {
			const [creator, editor] = await Promise.all([
				insertTestActor(tx, ROLE.CAM_PHARMACIST),
				insertTestActor(tx, ROLE.CAM_PHARMACIST)
			]);
			const { code } = await createProcedure(
				creator,
				{ name: `Nebulizer ${uniqueSuffix()}` },
				context
			);
			const created = await findProcedure(tx, code);
			expect(created).toMatchObject({
				createdBy: creator.userId,
				updatedBy: null,
				updatedAt: null
			});

			const newName = `Nebulizer Anak ${uniqueSuffix()}`;
			await updateProcedure(editor, created.id, { name: newName }, context);
			const edited = await findProcedure(tx, code);
			expect(edited.name).toBe(newName);
			expect(edited.createdBy).toBe(creator.userId);
			expect(edited.updatedBy).toBe(editor.userId);
			expect(edited.updatedAt).toBeInstanceOf(Date);
		});
	});

	it('memakai jumlah query yang sama untuk 1 dan 50 tindakan', async () => {
		await withRollback(async (tx) => {
			const listPage = () => listProcedurePage({ search: 'Jahit', paging: TEST_LIST.paging });
			await insertProcedure(tx);
			const single = await countQueries(() => listPage());
			await Promise.all(Array.from({ length: 49 }, () => insertProcedure(tx)));
			const many = await countQueries(() => listPage());

			expect(many).toBe(single);
		});
	});
});

describe('harga tindakan per perusahaan (D-73)', () => {
	it('Admin IHC hanya melihat dan mengatur harga perusahaannya; harga 0 berarti gratis', async () => {
		await withRollback(async (tx) => {
			await Promise.all([insertTestClinic(tx, COMPANY_A), insertTestClinic(tx, COMPANY_B)]);
			const pharmacist = await insertTestActor(tx, ROLE.CAM_PHARMACIST);
			const admin = await insertTestActor(tx, ROLE.IHC_ADMIN, COMPANY_A);
			const procedureId = await insertProcedure(tx);

			await setProcedurePrice(
				pharmacist,
				procedureId,
				{ companyId: COMPANY_B, unitPrice: 8000 },
				context
			);
			await setProcedurePrice(admin, procedureId, { companyId: COMPANY_A, unitPrice: 0 }, context);
			await expect(
				setProcedurePrice(admin, procedureId, { companyId: COMPANY_B, unitPrice: 1 }, context)
			).rejects.toThrow(NotFoundError);

			expect(await priceRowsOf(admin, procedureId)).toEqual([
				{ companyId: COMPANY_A, unitPriceCents: 0 }
			]);
			expect(await priceRowsOf(pharmacist, procedureId)).toEqual([
				{ companyId: COMPANY_A, unitPriceCents: 0 },
				{ companyId: COMPANY_B, unitPriceCents: 800_000 }
			]);
		});
	});
});

// Satu kunjungan yang sedang ditangani perawat di perusahaan A.
async function setupVisit(tx: Tx) {
	await insertTestClinic(tx, COMPANY_A);
	const nurse = await insertTestActor(tx, ROLE.CLINIC_STAFF, COMPANY_A);
	const { id: encounterId } = await registerAndStartVisit(
		nurse,
		patientSchema.parse({
			companyId: COMPANY_A,
			name: 'PASIEN TINDAKAN',
			birthDate: '1990-04-05',
			sex: 'MALE'
		}),
		context
	);
	return { nurse, encounterId };
}

describe('tindakan di kunjungan (D-73)', () => {
	it('menyimpan harga perusahaan yang berlaku, dan kosong jika belum diatur', async () => {
		await withRollback(async (tx) => {
			const { nurse, encounterId } = await setupVisit(tx);
			const [priced, unpriced] = await Promise.all([
				insertProcedure(tx, 'Jahit luka'),
				insertProcedure(tx, 'Nebulizer')
			]);
			await repository.insertPrices(tx, [
				{
					companyId: COMPANY_A,
					procedureId: priced,
					unitPrice: '50000.00',
					createdBy: nurse.userId
				},
				{
					companyId: COMPANY_B,
					procedureId: priced,
					unitPrice: '75000.00',
					createdBy: nurse.userId
				}
			]);

			await performProcedure(
				nurse,
				encounterId,
				{ procedureId: priced, qty: 2, note: 'Lengan' },
				context
			);
			await performProcedure(
				nurse,
				encounterId,
				{ procedureId: unpriced, qty: 1, note: '' },
				context
			);

			const rows = await tx
				.select({ qty: encounterProcedures.qty, unitPrice: encounterProcedures.unitPrice })
				.from(encounterProcedures)
				.where(eq(encounterProcedures.encounterId, encounterId))
				.orderBy(encounterProcedures.id);
			expect(rows).toEqual([
				{ qty: 2, unitPrice: '50000.00' },
				{ qty: 1, unitPrice: null }
			]);
		});
	});

	it('tindakan nonaktif ditolak, dan perawat klinik lain mendapat 404', async () => {
		await withRollback(async (tx) => {
			const { nurse, encounterId } = await setupVisit(tx);
			const procedureId = await insertProcedure(tx);
			const outsider = await insertTestActor(tx, ROLE.CLINIC_STAFF, 'CMP-LAIN');
			const input = { procedureId, qty: 1, note: '' };

			await expect(performProcedure(outsider, encounterId, input, context)).rejects.toThrow(
				NotFoundError
			);
			await repository.setProcedureActive(tx, procedureId, false, nurse.userId);
			await expect(performProcedure(nurse, encounterId, input, context)).rejects.toThrow(
				ValidationError
			);
		});
	});

	it('pembatalan menyimpan alasan, hanya sekali, dan ditolak setelah kunjungan selesai', async () => {
		await withRollback(async (tx) => {
			const { nurse, encounterId } = await setupVisit(tx);
			const procedureId = await insertProcedure(tx);
			const perform = () =>
				performProcedure(nurse, encounterId, { procedureId, qty: 1, note: '' }, context);
			await perform();
			const [first] = await listEncounterProcedures(encounterId);
			if (!first) throw new Error('Tindakan tidak tercatat');
			const cancel = (encounterProcedureId: number) =>
				cancelEncounterProcedure(
					nurse,
					encounterId,
					{ encounterProcedureId, reason: 'Salah pilih' },
					context
				);

			await cancel(first.id);
			await expect(cancel(first.id)).rejects.toThrow(ConflictError);
			const [cancelled] = await listEncounterProcedures(encounterId);
			expect(cancelled).toMatchObject({ cancelReason: 'Salah pilih' });
			expect(cancelled?.cancelledAt).toBeInstanceOf(Date);

			await perform();
			const finish = { outcome: OUTCOME.DISCHARGED, closingNote: 'Selesai', dueOn: '' };
			await finishEncounter(nurse, encounterId, finish, context);
			await expect(perform()).rejects.toThrow(ConflictError);
		});
	});

	it('kunjungan tidak bisa dibatalkan selama ada tindakan yang belum dibatalkan', async () => {
		await withRollback(async (tx) => {
			const { nurse, encounterId } = await setupVisit(tx);
			const procedureId = await insertProcedure(tx);
			await performProcedure(nurse, encounterId, { procedureId, qty: 1, note: '' }, context);
			const cancelVisit = () =>
				moveEncounter(
					nurse,
					encounterId,
					{ to: ENCOUNTER_STATUS.CANCELLED, reason: 'Pasien pergi' },
					context
				);

			await expect(cancelVisit()).rejects.toThrow(/Batalkan tindakannya/);
			const [row] = await listEncounterProcedures(encounterId);
			if (!row) throw new Error('Tindakan tidak tercatat');
			const input = { encounterProcedureId: row.id, reason: 'Pasien pergi' };
			await cancelEncounterProcedure(nurse, encounterId, input, context);
			await cancelVisit();
			const [encounter] = await tx
				.select({ status: ihcEncounters.status })
				.from(ihcEncounters)
				.where(eq(ihcEncounters.id, encounterId));
			expect(encounter?.status).toBe(ENCOUNTER_STATUS.CANCELLED);
		});
	});
});
