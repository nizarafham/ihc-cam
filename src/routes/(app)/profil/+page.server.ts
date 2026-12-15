import { fail, redirect } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { changeOwnPassword } from '#lib/features/account/password.server.ts';
import { changePasswordSchema } from '#lib/features/account/schema.ts';
import { getOwnProfile } from '#lib/features/account/service.server.ts';
import { requireActor, requireUser } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

// Setiap user yang login boleh melihat akunnya sendiri.
export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	const [profile, passwordForm] = await Promise.all([
		withHttpErrors(() => getOwnProfile(user.id)),
		superValidate(zod4(changePasswordSchema))
	]);
	return { ...profile, passwordForm };
};

export const actions: Actions = {
	gantiPassword: async ({ request, locals }) => {
		const actor = requireActor(locals);
		if (!locals.session) redirect(303, '/login');
		const form = await superValidate(request, zod4(changePasswordSchema));
		const input = form.data;
		form.data = { currentPassword: '', newPassword: '', confirmPassword: '' };
		if (!form.valid) return fail(400, { form });

		try {
			await changeOwnPassword(actor, locals.session.id, input, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Password diganti.');
	}
};
