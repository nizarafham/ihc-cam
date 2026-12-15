import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { auditLogs, loginAttempts, session } from '#lib/server/db/schema/index.ts';
import { insertTestActor } from '#lib/server/db/test/fixtures.ts';
import { withRollback } from '#lib/server/db/test/test-db.ts';
import {
	ForbiddenError,
	NotFoundError,
	TooManyRequestsError,
	ValidationError
} from '#lib/server/errors.ts';
import { AUDIT_ACTION, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MINUTES, ROLE } from './constants.ts';
import { withLoginLimit } from './login-limit.server.ts';
import { changeOwnPassword, resetPassword } from './password.server.ts';
import * as repository from './repository.server.ts';

vi.mock('#lib/server/db/index.ts', async () => {
	const { serviceDb } = await import('#lib/server/db/test/test-db.ts');
	return { db: serviceDb };
});

const context = { requestId: 'test' };
const COMPANY = 'TEST-PWD';
const OLD_PASSWORD = 'password-lama-1';
const NEW_PASSWORD = 'password-baru-1';

const wrongPassword = () => Promise.reject(new ValidationError('Email atau password salah.'));

// Akun dengan password dan dua sesi, seperti masuk dari dua perangkat.
async function insertAccount(tx: Tx, companyId = COMPANY) {
	const userId = crypto.randomUUID();
	const email = `${userId}@ihc.test`;
	const now = new Date();
	await repository.insertUser(tx, { id: userId, name: 'Akun Test', email, now });
	await repository.insertCredentialAccount(tx, {
		id: crypto.randomUUID(),
		userId,
		passwordHash: await hashPassword(OLD_PASSWORD),
		now
	});
	await giveRole(tx, userId, ROLE.CLINIC_STAFF, companyId);
	const sessionIds = [crypto.randomUUID(), crypto.randomUUID()] as const;
	await tx.insert(session).values(
		sessionIds.map((id) => ({
			id,
			token: id,
			userId,
			expiresAt: new Date(now.getTime() + 60_000),
			createdAt: now,
			updatedAt: now
		}))
	);
	return { userId, email, sessionIds };
}

async function giveRole(
	tx: Tx,
	userId: string,
	role: typeof ROLE.CLINIC_STAFF | typeof ROLE.CAM_PHARMACIST,
	companyId: string | null
) {
	const userRoleId = await repository.insertUserRole(tx, { userId, role, createdBy: userId });
	if (companyId) await repository.insertScope(tx, userRoleId, companyId);
}

async function sessionsOf(tx: Tx, userId: string) {
	const rows = await tx.select({ id: session.id }).from(session).where(eq(session.userId, userId));
	return rows.map((row) => row.id);
}

async function isPassword(tx: Tx, userId: string, password: string) {
	const hash = await repository.findPasswordHash(tx, userId);
	return hash ? verifyPassword({ hash, password }) : false;
}

const auditCount = (tx: Tx, userId: string, action: string) =>
	tx.$count(auditLogs, and(eq(auditLogs.entityId, userId), eq(auditLogs.action, action)));

const changeInput = (currentPassword: string) => ({
	currentPassword,
	newPassword: NEW_PASSWORD,
	confirmPassword: NEW_PASSWORD
});

describe('batas percobaan login (D-85)', () => {
	// Serentak, supaya penebak tidak bisa melewati batas dengan mengirim banyak permintaan sekaligus.
	const failLogin = (email: string, times: number) =>
		Promise.all(
			Array.from({ length: times }, () =>
				expect(withLoginLimit(email, wrongPassword)).rejects.toThrow(ValidationError)
			)
		);

	it('menolak setelah lima kali salah, walaupun password berikutnya benar', async () => {
		await withRollback(async () => {
			const email = 'batas-satu@ihc.test';
			await failLogin(email, LOGIN_MAX_ATTEMPTS);
			const check = vi.fn(() => Promise.resolve(true));
			await expect(withLoginLimit(email, check)).rejects.toThrow(TooManyRequestsError);
			expect(check).not.toHaveBeenCalled();
			// Akun lain tidak ikut terkunci.
			expect(await withLoginLimit('batas-dua@ihc.test', check)).toBe(true);
		});
	});

	it('bisa lagi setelah masa tunggu; percobaan yang ditolak tidak memperpanjangnya', async () => {
		await withRollback(async (tx) => {
			const email = 'batas-tunggu@ihc.test';
			await failLogin(email, LOGIN_MAX_ATTEMPTS);
			await expect(withLoginLimit(email, wrongPassword)).rejects.toThrow(TooManyRequestsError);
			expect(await repository.countLoginAttempts(tx, email)).toBe(LOGIN_MAX_ATTEMPTS);

			const createdAt = new Date(Date.now() - (LOGIN_WINDOW_MINUTES + 1) * 60_000);
			await tx.update(loginAttempts).set({ createdAt }).where(eq(loginAttempts.email, email));
			expect(await withLoginLimit(email, () => Promise.resolve('masuk'))).toBe('masuk');
		});
	});

	it('login yang berhasil mengulang hitungan dari nol', async () => {
		await withRollback(async (tx) => {
			const email = 'batas-ulang@ihc.test';
			await failLogin(email, LOGIN_MAX_ATTEMPTS - 1);
			await withLoginLimit(email, () => Promise.resolve(true));
			expect(await repository.countLoginAttempts(tx, email)).toBe(0);
		});
	});
});

describe('ganti password sendiri (D-85)', () => {
	it('mencabut sesi lain dan mencatatnya tanpa isi password', async () => {
		await withRollback(async (tx) => {
			const { userId, sessionIds } = await insertAccount(tx);
			const actor: Actor = { userId, grants: [] };
			await changeOwnPassword(actor, sessionIds[0], changeInput(OLD_PASSWORD), context);

			expect(await isPassword(tx, userId, NEW_PASSWORD)).toBe(true);
			expect(await sessionsOf(tx, userId)).toEqual([sessionIds[0]]);
			const [entry] = await tx
				.select({ before: auditLogs.before, after: auditLogs.after })
				.from(auditLogs)
				.where(
					and(eq(auditLogs.entityId, userId), eq(auditLogs.action, AUDIT_ACTION.PASSWORD_CHANGED))
				);
			expect(entry).toEqual({ before: null, after: null });
		});
	});

	it('ditolak jika password sekarang salah, dan percobaannya ikut dibatasi', async () => {
		await withRollback(async (tx) => {
			const { userId, email, sessionIds } = await insertAccount(tx);
			const actor: Actor = { userId, grants: [] };
			await expect(
				changeOwnPassword(actor, sessionIds[0], changeInput('salah'), context)
			).rejects.toThrow(ValidationError);

			expect(await isPassword(tx, userId, OLD_PASSWORD)).toBe(true);
			expect(await sessionsOf(tx, userId)).toHaveLength(2);
			expect(await repository.countLoginAttempts(tx, email)).toBe(1);
		});
	});
});

describe('atur ulang password oleh admin (D-85)', () => {
	const input = { password: NEW_PASSWORD };

	it('mencabut semua sesi dan membuka kunci login', async () => {
		await withRollback(async (tx) => {
			const admin = await insertTestActor(tx, ROLE.IHC_ADMIN, COMPANY);
			const { userId, email } = await insertAccount(tx);
			await repository.insertLoginAttempt(tx, email, new Date());
			await resetPassword(admin, userId, input, context);

			expect(await isPassword(tx, userId, NEW_PASSWORD)).toBe(true);
			expect(await sessionsOf(tx, userId)).toEqual([]);
			expect(await repository.countLoginAttempts(tx, email)).toBe(0);
			expect(await auditCount(tx, userId, AUDIT_ACTION.PASSWORD_RESET)).toBe(1);
		});
	});

	it('Admin IHC ditolak untuk akun perusahaan lain dan akun yang aksesnya lebih luas', async () => {
		await withRollback(async (tx) => {
			const admin = await insertTestActor(tx, ROLE.IHC_ADMIN, COMPANY);
			const outsider = await insertAccount(tx, 'TEST-LAIN');
			await expect(resetPassword(admin, outsider.userId, input, context)).rejects.toThrow(
				NotFoundError
			);

			const wider = await insertAccount(tx);
			await giveRole(tx, wider.userId, ROLE.CAM_PHARMACIST, null);
			await expect(resetPassword(admin, wider.userId, input, context)).rejects.toThrow(
				ForbiddenError
			);
			expect(await isPassword(tx, wider.userId, OLD_PASSWORD)).toBe(true);
		});
	});
});
