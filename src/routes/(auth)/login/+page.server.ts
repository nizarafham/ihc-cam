import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { withLoginLimit } from '#lib/features/account/login-limit.server.ts';
import { loginSchema } from '#lib/features/account/schema.ts';
import { auth } from '#lib/server/auth.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) redirect(303, '/');
	return { form: await superValidate(zod4(loginSchema)) };
};

export const actions: Actions = {
	masuk: async ({ request }) => {
		const form = await superValidate(request, zod4(loginSchema));
		if (!form.valid) return fail(400, { form });

		const { email, password } = form.data;
		form.data.password = '';
		try {
			await withLoginLimit(email, () =>
				auth.api.signInEmail({ body: { email, password }, headers: request.headers })
			);
		} catch (cause) {
			if (!(cause instanceof APIError)) return formFailure(form, cause);
			// Pesan sama untuk password salah dan akun nonaktif supaya status akun tidak terungkap.
			return message(form, 'Login gagal. Periksa email dan password, atau hubungi Admin IHC.', {
				status: 400
			});
		}
		redirect(303, '/');
	},

	keluar: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		redirect(303, '/login');
	}
};
