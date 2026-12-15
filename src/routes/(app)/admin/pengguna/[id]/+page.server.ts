import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { ROLES_MANAGING_USERS } from '#lib/features/account/constants.ts';
import { grantableRoles } from '#lib/features/account/grants.ts';
import { resetPassword } from '#lib/features/account/password.server.ts';
import { accessSchema, resetPasswordSchema } from '#lib/features/account/schema.ts';
import {
	getUserDetail,
	grantAccess,
	listCompanyOptions,
	revokeAccess,
	setUserActive
} from '#lib/features/account/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

const PASSWORD_FORM_ID = 'password';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, ROLES_MANAGING_USERS);
	const [detail, form, passwordForm, companies] = await Promise.all([
		withHttpErrors(() => getUserDetail(actor, params.id)),
		superValidate(zod4(accessSchema)),
		superValidate(zod4(resetPasswordSchema), { id: PASSWORD_FORM_ID }),
		listCompanyOptions(actor)
	]);
	const roles = grantableRoles(actor.grants);
	if (roles[0]) form.data.role = roles[0];
	return { ...detail, form, passwordForm, companies, roles };
};

export const actions: Actions = {
	beriAkses: async ({ request, locals, params }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		const form = await superValidate(request, zod4(accessSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await grantAccess(actor, params.id, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Akses diberikan.');
	},

	cabutAkses: async ({ request, locals, params }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		const input = accessSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data akses tidak valid.' });

		try {
			await revokeAccess(actor, params.id, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Akses dicabut.' };
	},

	aturUlangPassword: async ({ request, locals, params }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		const form = await superValidate(request, zod4(resetPasswordSchema), { id: PASSWORD_FORM_ID });
		const input = { ...form.data };
		form.data.password = '';
		if (!form.valid) return fail(400, { form });

		try {
			await resetPassword(actor, params.id, input, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Password diatur ulang.');
	},

	nonaktifkan: async ({ locals, params }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		try {
			await setUserActive(actor, params.id, false, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Akun dinonaktifkan. Sesi yang berjalan sudah dicabut.' };
	},

	aktifkan: async ({ locals, params }) => {
		const actor = requireRole(locals, ROLES_MANAGING_USERS);
		try {
			await setUserActive(actor, params.id, true, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Akun diaktifkan.' };
	}
};
