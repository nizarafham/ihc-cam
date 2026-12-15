import { companyFilterOf, grantCoversCompany } from '#lib/features/account/grants.ts';
import { auditActor, recordAudit, recordAudits, type RequestContext } from '#lib/server/audit.ts';
import { listWindow, type ListQuery } from '#lib/list-query.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError, OutOfScopeError } from '#lib/server/errors.ts';
import {
	AUDIT_ACTION,
	AUDIT_ENTITY,
	FOLLOW_UP_STATUS,
	FOLLOW_UP_TRANSITIONS,
	type FollowUpStatus
} from './constants.ts';
import * as repository from './repository.server.ts';

export async function listOpenFollowUps(actor: Actor, { range, paging }: ListQuery) {
	const filter = companyFilterOf(actor.grants);
	const query = {
		companyIds: filter.all ? null : filter.companyIds,
		status: FOLLOW_UP_STATUS.SCHEDULED,
		range
	};
	const [followUps, total] = await Promise.all([
		repository.listFollowUps(db, { ...query, ...listWindow(paging) }),
		repository.countFollowUps(db, query)
	]);
	return { followUps, total };
}

// Status jadwal hanya berubah lewat sini. Barisnya dikunci supaya satu jadwal
// tidak dipakai dua kunjungan sekaligus.
async function closeFollowUp(
	tx: Tx,
	actor: Actor,
	followUpId: number,
	close: { to: FollowUpStatus; visitEncounterId?: number; closeReason?: string }
) {
	const followUp = await repository.lockFollowUp(tx, followUpId);
	if (!followUp) throw new NotFoundError();
	const source = await repository.findEncounterById(tx, followUp.encounterId);
	if (!source) throw new NotFoundError();
	if (!actor.grants.some((grant) => grantCoversCompany(grant, source.companyId))) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.FOLLOW_UP,
			entityId: followUpId,
			companyId: source.companyId
		});
	}
	if (!FOLLOW_UP_TRANSITIONS[followUp.status as FollowUpStatus].includes(close.to)) {
		throw new ConflictError('Jadwal kontrol ini sudah ditutup. Muat ulang halaman.');
	}
	await repository.updateFollowUp(tx, followUpId, {
		status: close.to,
		visitEncounterId: close.visitEncounterId,
		closeReason: close.closeReason,
		closedBy: actor.userId,
		closedAt: new Date()
	});
	return source;
}

// Dipanggil saat pasien datang kontrol, di transaksi yang membuat kunjungannya (D-62).
export async function completeFollowUp(
	tx: Tx,
	actor: Actor,
	followUpId: number,
	visit: { encounterId: number; patientId: number }
): Promise<void> {
	const source = await closeFollowUp(tx, actor, followUpId, {
		to: FOLLOW_UP_STATUS.DONE,
		visitEncounterId: visit.encounterId
	});
	if (source.patientId !== visit.patientId) throw new NotFoundError();
}

export async function cancelFollowUp(
	actor: Actor,
	followUpId: number,
	reason: string,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const source = await closeFollowUp(tx, actor, followUpId, {
			to: FOLLOW_UP_STATUS.CANCELLED,
			closeReason: reason
		});
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.FOLLOW_UP_CANCELLED,
			entityType: AUDIT_ENTITY.FOLLOW_UP,
			entityId: String(followUpId),
			companyId: source.companyId,
			patientId: String(source.patientId),
			reason
		});
	});
}

const TRANSFER_REASON = 'Pasien pindah perusahaan.';

// Klinik lama tidak bisa lagi membuka pasien yang pindah, jadi jadwal kontrolnya ditutup (D-70).
export async function cancelFollowUpsOnTransfer(
	tx: Tx,
	actor: Actor,
	patientId: number,
	context: RequestContext
): Promise<void> {
	const from = FOLLOW_UP_STATUS.SCHEDULED;
	const to = FOLLOW_UP_STATUS.CANCELLED;
	if (!FOLLOW_UP_TRANSITIONS[from].includes(to)) throw new Error('Peta transisi jadwal berubah');
	const followUps = await repository.listFollowUpsOfPatients(tx, [patientId], from);
	await repository.updateFollowUpsIf(
		tx,
		followUps.map((followUp) => followUp.id),
		from,
		{ status: to, closedBy: actor.userId, closedAt: new Date(), closeReason: TRANSFER_REASON }
	);
	await recordAudits(
		tx,
		followUps.map((followUp) => ({
			...auditActor(actor, context),
			action: AUDIT_ACTION.FOLLOW_UP_CANCELLED,
			entityType: AUDIT_ENTITY.FOLLOW_UP,
			entityId: String(followUp.id),
			companyId: followUp.companyId,
			patientId: String(patientId),
			reason: TRANSFER_REASON
		}))
	);
}
