import { getNotificationSummary } from '#lib/features/notification/service.server.ts';
import { requireActor, requireUser } from '#lib/server/authz.ts';
import type { LayoutServerLoad } from './$types';

// Hanya data tampilan (nama, role untuk menu, angka notifikasi). Proteksi tetap di setiap load dan action.
export const load: LayoutServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	return {
		user: { name: user.name, email: user.email },
		roles: locals.grants.map((grant) => grant.role),
		notificationSummary: await getNotificationSummary(requireActor(locals))
	};
};
