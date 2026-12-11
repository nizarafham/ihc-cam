import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { ROLES_MANAGING_USERS } from '#lib/features/account/constants.ts';
import { grantableRoles } from '#lib/features/account/grants.ts';
import { createUserSchema } from '#lib/features/account/schema.ts';
import { createUser, listCompanyOptions } from '#lib/features/account/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const actor = requireRole(locals, ROLES_MANAGING_USERS);
	const [form, companies] = await Promise.all([
		superValidate(zod4(createUserSchema)),
		listCompanyOptions(actor)
	]);
	const roles = grantableRoles(actor.grants);
	// Default enum superforms adalah role pertama (Superadmin); pakai role pertama yang boleh diberikan.
	if (roles[0]) form.data.role = roles[0];
	return { form, companies, roles };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		const form = await superValidate(request, zod4(createUserSchema));
		if (!form.valid) return fail(400, { form });

		let userId: string;
		try {
			userId = await createUser(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			form.data.password = '';
			return formFailure(form, cause);
		}
		redirect(303, `/admin/pengguna/${userId}`);
	}
};
