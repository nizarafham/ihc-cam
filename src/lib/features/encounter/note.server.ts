import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { lockEncounter, requirePermission } from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import { AUDIT_ACTION, NOTE_KIND, type NoteKind } from './constants.ts';
import type { EncounterPermissions } from './permissions.ts';
import * as repository from './repository.server.ts';
import type { AddendumInput, ProgressNoteInput } from './schema.ts';

async function addNote(
	actor: Actor,
	encounterId: number,
	note: { kind: NoteKind; text: string; reason: string | null },
	permission: keyof EncounterPermissions,
	context: RequestContext
) {
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, permission);
		await repository.insertNote(tx, { ...note, encounterId, authorUserId: actor.userId });
		await auditEncounter(tx, actor, context, encounter, {
			action: AUDIT_ACTION.NOTE_ADDED,
			after: { kind: note.kind },
			reason: note.reason
		});
	});
}

// Perkembangan selama kunjungan, termasuk saat observasi (FR-IHC-031).
export async function addProgressNote(
	actor: Actor,
	encounterId: number,
	input: ProgressNoteInput,
	context: RequestContext
) {
	const note = { kind: NOTE_KIND.PROGRESS, text: input.text, reason: null };
	await addNote(actor, encounterId, note, 'canCare', context);
}

// Satu-satunya cara mengoreksi kunjungan yang sudah selesai (D-61, FR-IHC-021).
export async function addAddendum(
	actor: Actor,
	encounterId: number,
	input: AddendumInput,
	context: RequestContext
) {
	const note = { kind: NOTE_KIND.ADDENDUM, text: input.text, reason: input.reason };
	await addNote(actor, encounterId, note, 'canAddendum', context);
}
