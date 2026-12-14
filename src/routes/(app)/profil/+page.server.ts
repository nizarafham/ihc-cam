import { getOwnProfile } from '#lib/features/account/service.server.ts';
import { requireUser } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import type { PageServerLoad } from './$types';

// Setiap user yang login boleh melihat akunnya sendiri.
export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	return withHttpErrors(() => getOwnProfile(user.id));
};
