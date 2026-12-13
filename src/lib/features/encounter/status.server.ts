import { todayInJakarta } from '#lib/dates.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { ValidationError } from '#lib/server/errors.ts';
import {
	lockEncounter,
	requireAllowed,
	requirePermission,
	type LockedEncounter
} from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import {
	AUDIT_ACTION,
	DIAGNOSIS_KIND,
	ENCOUNTER_STATUS,
	FOLLOW_UP_STATUS,
	OUTCOME,
	type EncounterStatus
} from './constants.ts';
import type { EncounterPermissions } from './permissions.ts';
import * as repository from './repository.server.ts';
import type { EncounterChanges } from './repository.server.ts';
import type { FinishInput, MoveInput } from './schema.ts';

type MoveTarget = MoveInput['to'];

// Status hanya berubah lewat sini. Baris kunjungan sudah dikunci lockEncounter.
async function changeStatus(
	tx: Tx,
	actor: Actor,
	context: RequestContext,
	encounter: LockedEncounter,
	change: { to: EncounterStatus; note: string | null; values?: EncounterChanges; at: Date }
) {
	await repository.updateEncounter(
		tx,
		encounter.id,
		{ ...change.values, status: change.to },
		actor.userId
	);
	await repository.insertEvent(tx, {
		encounterId: encounter.id,
		fromStatus: encounter.status,
		toStatus: change.to,
		actorUserId: actor.userId,
		note: change.note,
		createdAt: change.at
	});
	await auditEncounter(tx, actor, context, encounter, {
		action: AUDIT_ACTION.ENCOUNTER_STATUS_CHANGED,
		before: { status: encounter.status, doctorId: encounter.doctorId },
		after: { ...change.values, status: change.to },
		reason: change.note
	});
}

const MOVE_PERMISSION: Record<MoveTarget, (permissions: EncounterPermissions) => boolean> = {
	IN_NURSING: (permissions) => permissions.canReturnToNursing,
	WAITING_DOCTOR: (permissions) => permissions.canSendToDoctor,
	WITH_DOCTOR: (permissions) => permissions.canStartExam || permissions.canTakeOver,
	OBSERVATION: (permissions) => permissions.canObserve,
	CANCELLED: (permissions) => permissions.canCancel
};

// Observasi, batal, dan pengembalian dari dokter selalu disertai catatan (D-60, D-61).
function moveNeedsReason(from: EncounterStatus, to: MoveTarget): boolean {
	if (to === ENCOUNTER_STATUS.OBSERVATION || to === ENCOUNTER_STATUS.CANCELLED) return true;
	return to === ENCOUNTER_STATUS.IN_NURSING && from === ENCOUNTER_STATUS.WITH_DOCTOR;
}

async function requireMoveConditions(tx: Tx, encounter: LockedEncounter, input: MoveInput) {
	if (moveNeedsReason(encounter.status, input.to) && !input.reason) {
		throw new ValidationError('Catatan wajib diisi.');
	}
	if (
		input.to === ENCOUNTER_STATUS.WAITING_DOCTOR &&
		!(await repository.findAssessment(tx, encounter.id))
	) {
		throw new ValidationError('Isi asesmen dulu sebelum mengirim ke dokter.');
	}
	if (
		input.to === ENCOUNTER_STATUS.CANCELLED &&
		(await repository.hasActiveDispensing(tx, encounter.id))
	) {
		throw new ValidationError('Masih ada obat yang diberikan. Batalkan pemberian obatnya dulu.');
	}
	if (
		input.to === ENCOUNTER_STATUS.CANCELLED &&
		(await repository.hasActiveProcedure(tx, encounter.id))
	) {
		throw new ValidationError('Masih ada tindakan yang dicatat. Batalkan tindakannya dulu.');
	}
}

function moveValues(actor: Actor, input: MoveInput, now: Date): EncounterChanges | undefined {
	if (input.to === ENCOUNTER_STATUS.WITH_DOCTOR) return { doctorId: actor.userId };
	if (input.to === ENCOUNTER_STATUS.CANCELLED) {
		return { closingNote: input.reason, endedBy: actor.userId, endedAt: now };
	}
	return undefined;
}

// Semua perpindahan selain Selesai.
export async function moveEncounter(
	actor: Actor,
	encounterId: number,
	input: MoveInput,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requireAllowed(MOVE_PERMISSION[input.to](encounter.permissions));
		await requireMoveConditions(tx, encounter, input);
		const now = new Date();
		await changeStatus(tx, actor, context, encounter, {
			to: input.to,
			note: input.reason || null,
			values: moveValues(actor, input, now),
			at: now
		});
	});
}

// SOAP dan diagnosis utama ber-ICD-10 wajib jika pasien diperiksa dokter (D-63, D-67).
async function requireCompleteExam(tx: Tx, encounterId: number) {
	const soap = await repository.findSoap(tx, encounterId);
	if (!soap?.subjective || !soap.objective || !soap.assessment || !soap.plan) {
		throw new ValidationError('Lengkapi dan simpan keempat bagian SOAP sebelum menyelesaikan.');
	}
	const diagnoses = await repository.listDiagnoses(tx, encounterId);
	if (!diagnoses.some((row) => row.kind === DIAGNOSIS_KIND.PRIMARY)) {
		throw new ValidationError('Isi satu diagnosis utama dengan kode ICD-10 sebelum menyelesaikan.');
	}
}

export async function finishEncounter(
	actor: Actor,
	encounterId: number,
	input: FinishInput,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canFinish');
		if (encounter.status === ENCOUNTER_STATUS.WITH_DOCTOR) {
			await requireCompleteExam(tx, encounterId);
		}
		const now = new Date();
		if (input.outcome === OUTCOME.CONTROL) {
			if (input.dueOn <= todayInJakarta(now)) {
				throw new ValidationError('Tanggal kontrol harus setelah hari ini.');
			}
			await repository.insertFollowUp(tx, {
				encounterId,
				dueOn: input.dueOn,
				status: FOLLOW_UP_STATUS.SCHEDULED
			});
		}
		await changeStatus(tx, actor, context, encounter, {
			to: ENCOUNTER_STATUS.FINISHED,
			note: null,
			values: {
				outcome: input.outcome,
				closingNote: input.closingNote,
				endedBy: actor.userId,
				endedAt: now
			},
			at: now
		});
	});
}

export async function setWorkAccident(
	actor: Actor,
	encounterId: number,
	isWorkAccident: boolean,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canCare');
		await repository.updateEncounter(tx, encounterId, { isWorkAccident }, actor.userId);
		await auditEncounter(tx, actor, context, encounter, {
			action: AUDIT_ACTION.ENCOUNTER_WORK_ACCIDENT_SET,
			before: { isWorkAccident: encounter.isWorkAccident },
			after: { isWorkAccident }
		});
	});
}
