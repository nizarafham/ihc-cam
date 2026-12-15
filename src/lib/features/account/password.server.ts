import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ForbiddenError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { withLoginLimit } from './login-limit.server.ts';
import * as repository from './repository.server.ts';
import type { ChangePasswordInput, ResetPasswordInput } from './schema.ts';
import { getUserDetail } from './service.server.ts';

// Sesi di perangkat lain dicabut; sesi yang sedang dipakai tetap masuk (D-85).
export async function changeOwnPassword(
	actor: Actor,
	sessionId: string,
	input: ChangePasswordInput,
	context: RequestContext
): Promise<void> {
	const [user, currentHash] = await Promise.all([
		repository.findUserById(db, actor.userId),
		repository.findPasswordHash(db, actor.userId)
	]);
	if (!user || !currentHash) throw new NotFoundError();

	await withLoginLimit(user.email, async () => {
		const isCorrect = await verifyPassword({ hash: currentHash, password: input.currentPassword });
		if (!isCorrect) throw new ValidationError('Password sekarang salah.');
	});

	const passwordHash = await hashPassword(input.newPassword);
	await db.transaction(async (tx) => {
		await repository.updatePasswordHash(tx, user.id, passwordHash);
		await repository.deleteSessionsOfUser(tx, user.id, sessionId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PASSWORD_CHANGED,
			entityType: AUDIT_ENTITY.USER,
			entityId: user.id
		});
	});
}

// Hanya untuk akun yang boleh dikelola penuh, sama seperti menonaktifkan akun. Tanpa batas ini
// Admin IHC bisa masuk sebagai orang yang aksesnya lebih luas.
export async function resetPassword(
	actor: Actor,
	userId: string,
	input: ResetPasswordInput,
	context: RequestContext
): Promise<void> {
	const { user, canManage } = await getUserDetail(actor, userId);
	if (!canManage) throw new ForbiddenError();

	const passwordHash = await hashPassword(input.password);
	await db.transaction(async (tx) => {
		await repository.updatePasswordHash(tx, userId, passwordHash);
		await repository.deleteSessionsOfUser(tx, userId);
		await repository.deleteLoginAttemptsOf(tx, user.email);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PASSWORD_RESET,
			entityType: AUDIT_ENTITY.USER,
			entityId: userId
		});
	});
}
