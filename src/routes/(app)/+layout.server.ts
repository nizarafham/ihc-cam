import { requireUser } from '#lib/server/authz.ts';
import type { LayoutServerLoad } from './$types';

// Hanya data tampilan (nama dan role untuk menu). Proteksi tetap di setiap load dan action.
export const load: LayoutServerLoad = ({ locals }) => {
	const user = requireUser(locals);
	return {
		user: { name: user.name, email: user.email },
		roles: locals.grants.map((grant) => grant.role)
	};
};
