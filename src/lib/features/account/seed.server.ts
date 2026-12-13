// Data dummy lokal untuk `pnpm db:seed`, termasuk superadmin pertama (D-46). Hanya dipanggil dari scripts/seed.ts.
import { hashPassword } from 'better-auth/crypto';
import { createClinicLocation } from '#lib/features/inventory/location.server.ts';
import { recordAudit } from '#lib/server/audit.ts';
import type { Db, Tx } from '#lib/server/db/create-db.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, ROLE, type Role } from './constants.ts';
import * as repository from './repository.server.ts';

type SeedUser = { email: string; name: string; access: { role: Role; companyId: string | null }[] };

export const SEED_CLINICS = [
	{
		companyId: 'CMP-001',
		companyName: 'PT CONTOH SATU',
		name: 'Klinik IHC Contoh Satu',
		code: 'CMP001'
	},
	{
		companyId: 'CMP-002',
		companyName: 'PT CONTOH DUA',
		name: 'Klinik IHC Contoh Dua',
		code: 'CMP002'
	}
] as const;

const [SATU, DUA] = SEED_CLINICS.map((clinic) => clinic.companyId);

const PHARMACIST_EMAIL = 'farmasi.cam@ihc.test';

export const SEED_USERS: SeedUser[] = [
	{
		email: 'superadmin@ihc.test',
		name: 'Superadmin',
		access: [{ role: ROLE.SUPERADMIN, companyId: null }]
	},
	{
		email: PHARMACIST_EMAIL,
		name: 'Farmasi CAM',
		access: [{ role: ROLE.CAM_PHARMACIST, companyId: null }]
	},
	{
		email: 'purchasing@ihc.test',
		name: 'Purchasing CAM',
		access: [{ role: ROLE.PURCHASING, companyId: null }]
	},
	{
		email: 'admin.satu@ihc.test',
		name: 'Admin Klinik Satu',
		access: [{ role: ROLE.IHC_ADMIN, companyId: SATU ?? null }]
	},
	{
		email: 'dokter.satu@ihc.test',
		name: 'Dokter Klinik Satu',
		access: [{ role: ROLE.CLINIC_STAFF, companyId: SATU ?? null }]
	},
	{
		email: 'perawat.satu@ihc.test',
		name: 'Perawat Klinik Satu',
		access: [{ role: ROLE.CLINIC_STAFF, companyId: SATU ?? null }]
	},
	{
		email: 'pic.satu@ihc.test',
		name: 'PIC PT Contoh Satu',
		access: [{ role: ROLE.PIC, companyId: SATU ?? null }]
	},
	{
		email: 'admin.dua@ihc.test',
		name: 'Admin Klinik Dua',
		access: [{ role: ROLE.IHC_ADMIN, companyId: DUA ?? null }]
	},
	{
		email: 'perawat.dua@ihc.test',
		name: 'Perawat Klinik Dua',
		access: [{ role: ROLE.CLINIC_STAFF, companyId: DUA ?? null }]
	},
	{
		email: 'pic.dua@ihc.test',
		name: 'PIC PT Contoh Dua',
		access: [{ role: ROLE.PIC, companyId: DUA ?? null }]
	},
	{
		// Contoh D-40: dokter di klinik Satu dan admin di klinik Dua, tanpa hak dokter di Dua.
		email: 'dokter.ganda@ihc.test',
		name: 'Dokter Satu Admin Dua',
		access: [
			{ role: ROLE.CLINIC_STAFF, companyId: SATU ?? null },
			{ role: ROLE.IHC_ADMIN, companyId: DUA ?? null }
		]
	}
];

export const SEED_REASON = 'Seed data dummy';

// Hanya menambah klinik dan user yang belum ada, supaya seed baru bisa dijalankan di DB lama.
export async function seedAccounts(db: Db, options: { password: string }) {
	const [existingCompanyIds, existingEmails] = await Promise.all([
		repository.listExistingClinicCompanyIds(
			db,
			SEED_CLINICS.map((clinic) => clinic.companyId)
		),
		repository.listExistingEmails(
			db,
			SEED_USERS.map((user) => user.email)
		)
	]);
	const clinics = SEED_CLINICS.filter((clinic) => !existingCompanyIds.includes(clinic.companyId));
	const users = SEED_USERS.filter((user) => !existingEmails.includes(user.email));
	if (clinics.length === 0 && users.length === 0) return { created: 0 };

	const passwordHash = await hashPassword(options.password);
	const now = new Date();
	await db.transaction(async (tx) => {
		await Promise.all(clinics.map((clinic) => seedClinic(tx, clinic)));
		await Promise.all(users.map((user) => seedUser(tx, user, passwordHash, now)));
	});
	return { created: clinics.length + users.length };
}

async function seedClinic(tx: Tx, clinic: (typeof SEED_CLINICS)[number]) {
	const clinicId = await repository.insertClinic(tx, clinic, null);
	await createClinicLocation(tx, clinicId, null);
	await recordAudit(tx, {
		actorUserId: null,
		actorRole: null,
		action: AUDIT_ACTION.CLINIC_CREATED,
		entityType: AUDIT_ENTITY.CLINIC,
		entityId: String(clinicId),
		companyId: clinic.companyId,
		after: clinic,
		reason: SEED_REASON
	});
}

async function seedUser(tx: Tx, seed: SeedUser, passwordHash: string, now: Date) {
	const userId = crypto.randomUUID();
	await repository.insertUser(tx, { id: userId, name: seed.name, email: seed.email, now });
	await repository.insertCredentialAccount(tx, {
		id: crypto.randomUUID(),
		userId,
		passwordHash,
		now
	});
	await Promise.all(
		seed.access.map(async (access) => {
			const userRoleId = await repository.insertUserRole(tx, {
				userId,
				role: access.role,
				createdBy: userId
			});
			if (access.companyId) await repository.insertScope(tx, userRoleId, access.companyId);
		})
	);
	await recordAudit(tx, {
		actorUserId: null,
		actorRole: null,
		action: AUDIT_ACTION.USER_CREATED,
		entityType: AUDIT_ENTITY.USER,
		entityId: userId,
		after: { name: seed.name, email: seed.email, access: seed.access },
		reason: SEED_REASON
	});
}

// Penerimaan seed dicatat atas nama Farmasi CAM, karena ledger wajib punya pelaku.
export async function findSeedPharmacistId(db: Db): Promise<string> {
	const userId = await repository.findUserIdByEmail(db, PHARMACIST_EMAIL);
	if (!userId) throw new Error('Akun seed Farmasi CAM belum ada');
	return userId;
}
