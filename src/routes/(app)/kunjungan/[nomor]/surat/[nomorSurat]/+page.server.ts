import { findEncounterId } from '#lib/features/encounter/service.server.ts';
import { findLetterId, getLetter } from '#lib/features/letter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const letter = await withHttpErrors(async () => {
		const [encounterId, letterId] = await Promise.all([
			findEncounterId(params.nomor),
			findLetterId(params.nomorSurat)
		]);
		return getLetter(actor, encounterId, letterId, { requestId: locals.requestId });
	});
	return { letter, encounterNumber: params.nomor };
};
