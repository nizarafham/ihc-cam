import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { ROLE } from '#lib/features/account/constants.ts';
import { clinicSchema, clinicStatusSchema } from '#lib/features/account/schema.ts';
import {
	createClinic,
	listClinicPage,
	setClinicActive
} from '#lib/features/account/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, ROLE.SUPERADMIN);
	const { paging } = readListQuery(url.searchParams);
	const [result, form] = await Promise.all([
		listClinicPage(paging),
		superValidate(zod4(clinicSchema))
	]);
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging, form };
};

export const actions: Actions = {
	tambah: async ({ request, locals }) => {
		const actor = requireRole(locals, ROLE.SUPERADMIN);
		const form = await superValidate(request, zod4(clinicSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await createClinic(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Klinik ditambahkan.');
	},

	ubahStatus: async ({ request, locals }) => {
		const actor = requireRole(locals, ROLE.SUPERADMIN);
		const input = clinicStatusSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data klinik tidak valid.' });

		try {
			await setClinicActive(actor, input.data.clinicId, input.data.isActive, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: input.data.isActive ? 'Klinik diaktifkan.' : 'Klinik dinonaktifkan.' };
	}
};
