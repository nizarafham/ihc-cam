import { daysBetween, todayInJakarta } from '#lib/dates.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import {
	lockEncounter,
	requireEncounter,
	requirePermission
} from '#lib/features/encounter/access.server.ts';
import { DIAGNOSIS_KIND } from '#lib/features/encounter/constants.ts';
import { listEncounterDiagnoses } from '#lib/features/encounter/examination.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import {
	DOCUMENT_PREFIX,
	nextDocumentNumber,
	type CreatedDocument,
	type DocumentPrefix
} from '#lib/server/document-number.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, LETTER_TYPE, type LetterType } from './constants.ts';
import * as repository from './repository.server.ts';
import {
	letterContentSchema,
	type LetterContent,
	type ReferralInput,
	type SickLeaveInput
} from './schema.ts';

type Subject = { companyId: string; patientId: number };

const NUMBER_PREFIX: Record<LetterType, DocumentPrefix> = {
	[LETTER_TYPE.SICK_LEAVE]: DOCUMENT_PREFIX.SICK_LEAVE,
	[LETTER_TYPE.REFERRAL]: DOCUMENT_PREFIX.REFERRAL
};
type LetterHeader = Pick<LetterContent, 'clinicName' | 'companyName' | 'issuedOn' | 'patient'>;

function letterAudit(
	actor: Actor,
	context: RequestContext,
	subject: Subject,
	letterId: number,
	action: string
) {
	return {
		...auditActor(actor, context),
		action,
		entityType: AUDIT_ENTITY.LETTER,
		entityId: String(letterId),
		companyId: subject.companyId,
		patientId: String(subject.patientId)
	};
}

// Scope kunjungan sudah dicek pemanggil lewat service encounter.
export async function listLetters(encounterId: number) {
	const letters = await repository.listLetters(db, encounterId);
	return letters.map((letter) => ({ ...letter, type: letter.type as LetterType }));
}

export type RestPeriod = { restFrom: string; restUntil: string; restDays: number };

// Masa istirahat dari surat sakit yang tidak dibatalkan, per kunjungan. Surat terbaru yang dipakai.
export async function listRestPeriods(encounterIds: number[]): Promise<Map<number, RestPeriod>> {
	const letters = await repository.listActiveSickLeaves(db, encounterIds);
	const periods = new Map<number, RestPeriod>();
	for (const letter of letters) {
		const content = letterContentSchema.parse(letter.content);
		if (content.type !== LETTER_TYPE.SICK_LEAVE) continue;
		const { restFrom, restUntil, restDays } = content;
		periods.set(letter.encounterId, { restFrom, restUntil, restDays });
	}
	return periods;
}

// Nomor di URL diubah ke id. Scope dicek getLetter lewat kunjungannya.
export async function findLetterId(number: string): Promise<number> {
	const id = await repository.findLetterIdByNumber(db, number);
	if (!id) throw new NotFoundError();
	return id;
}

export async function getLetter(
	actor: Actor,
	encounterId: number,
	letterId: number,
	context: RequestContext
) {
	const encounter = await requireEncounter(db, actor, encounterId);
	const letter = await repository.findLetter(db, encounterId, letterId);
	if (!letter) throw new NotFoundError();
	await recordViewOnce(
		letterAudit(actor, context, encounter, letterId, AUDIT_ACTION.LETTER_VIEWED)
	);
	return { ...letter, content: letterContentSchema.parse(letter.content) };
}

// Surat hanya dibuat akun yang memeriksa, dan tidak bisa diubah setelah dibuat (D-66, D-69).
async function issueLetter(
	actor: Actor,
	encounterId: number,
	context: RequestContext,
	write: (tx: Tx, header: LetterHeader) => Promise<LetterContent>
): Promise<CreatedDocument> {
	return db.transaction(async (tx) => {
		requirePermission(await lockEncounter(tx, actor, encounterId), 'canIssueLetter');
		const encounter = await requireEncounter(tx, actor, encounterId);
		const content = await write(tx, {
			clinicName: encounter.clinicName,
			companyName: encounter.companyName,
			issuedOn: todayInJakarta(),
			patient: {
				name: encounter.patientName,
				employeeNumber: encounter.employeeNumber,
				birthDate: encounter.birthDate,
				sex: encounter.sex,
				department: encounter.department
			}
		});
		const number = await nextDocumentNumber(
			tx,
			NUMBER_PREFIX[content.type],
			encounter.clinicCode,
			new Date()
		);
		const letterId = await repository.insertLetter(tx, {
			number,
			encounterId,
			type: content.type,
			content,
			issuedBy: actor.userId
		});
		await recordAudit(tx, {
			...letterAudit(actor, context, encounter, letterId, AUDIT_ACTION.LETTER_ISSUED),
			after: { type: content.type, number }
		});
		return { id: letterId, number };
	});
}

export async function issueSickLeave(
	actor: Actor,
	encounterId: number,
	input: SickLeaveInput,
	context: RequestContext
): Promise<CreatedDocument> {
	return issueLetter(actor, encounterId, context, (_tx, header) =>
		Promise.resolve({
			type: LETTER_TYPE.SICK_LEAVE,
			...header,
			doctorName: input.doctorName,
			restFrom: input.restFrom,
			restUntil: input.restUntil,
			// Hari pertama ikut dihitung.
			restDays: daysBetween(input.restFrom, input.restUntil) + 1,
			note: input.note || null
		})
	);
}

export async function issueReferral(
	actor: Actor,
	encounterId: number,
	input: ReferralInput,
	context: RequestContext
): Promise<CreatedDocument> {
	return issueLetter(actor, encounterId, context, async (tx, header) => {
		const diagnoses = await listEncounterDiagnoses(tx, encounterId);
		if (!diagnoses.some((row) => row.kind === DIAGNOSIS_KIND.PRIMARY)) {
			throw new ValidationError('Isi dan simpan diagnosis utama sebelum membuat surat rujukan.');
		}
		return {
			type: LETTER_TYPE.REFERRAL,
			...header,
			...input,
			treatment: input.treatment || null,
			diagnoses: diagnoses.map(({ kind, icd10Code, name }) => ({ kind, icd10Code, name }))
		};
	});
}

export async function voidLetter(
	actor: Actor,
	encounterId: number,
	input: { letterId: number; reason: string },
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canIssueLetter');
		const letter = await repository.findLetter(tx, encounterId, input.letterId);
		if (!letter) throw new NotFoundError();
		if (letter.voidedAt) throw new ConflictError('Surat ini sudah dibatalkan.');
		await repository.voidLetter(tx, letter.id, {
			voidedBy: actor.userId,
			voidedAt: new Date(),
			voidReason: input.reason
		});
		await recordAudit(tx, {
			...letterAudit(actor, context, encounter, letter.id, AUDIT_ACTION.LETTER_VOIDED),
			reason: input.reason
		});
	});
}
