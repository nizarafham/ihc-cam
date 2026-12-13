// Foto obat/BHP (D-78). Dikompres di browser; server hanya memeriksa batas dan isinya.
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, MAX_PHOTO_BYTES } from './constants.ts';
import { detectPhotoType } from './photo-type.ts';
import * as repository from './repository.server.ts';

type PhotoDates = { createdAt: Date | null; updatedAt: Date | null };

// Dipakai sebagai ?v= di URL foto, supaya browser boleh menyimpan foto lama sampai fotonya diganti.
export function photoVersion(photo: PhotoDates): number | null {
	return (photo.updatedAt ?? photo.createdAt)?.getTime() ?? null;
}

export async function setItemPhoto(
	actor: Actor,
	itemId: number,
	photo: Blob,
	context: RequestContext
): Promise<void> {
	if (photo.size > MAX_PHOTO_BYTES) throw new ValidationError('Foto maksimal 200 KB.');
	const content = Buffer.from(await photo.arrayBuffer());
	const contentType = detectPhotoType(content);
	if (!contentType) throw new ValidationError('Foto harus JPG, PNG, atau WebP.');

	await db.transaction(async (tx) => {
		const [item, before] = await Promise.all([
			repository.findItemById(tx, itemId),
			repository.findPhotoMeta(tx, itemId)
		]);
		if (!item) throw new NotFoundError();
		await repository.upsertPhoto(
			tx,
			{ itemId, contentType, sizeBytes: content.length, content },
			actor.userId
		);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.ITEM_PHOTO_SET,
			entityType: AUDIT_ENTITY.ITEM,
			entityId: String(itemId),
			before: before ? { contentType: before.contentType, sizeBytes: before.sizeBytes } : null,
			after: { contentType, sizeBytes: content.length }
		});
	});
}

export async function getItemPhoto(itemId: number) {
	const photo = await repository.findPhoto(db, itemId);
	if (!photo) throw new NotFoundError();
	return photo;
}
