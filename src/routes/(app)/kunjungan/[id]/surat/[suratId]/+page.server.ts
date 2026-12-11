import { getLetter } from '#lib/features/letter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { idParam } from '#lib/server/params.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const encounterId = idParam(params.id);
	const letter = await withHttpErrors(() =>
		getLetter(actor, encounterId, idParam(params.suratId), { requestId: locals.requestId })
	);
	return { letter, encounterId };
};
