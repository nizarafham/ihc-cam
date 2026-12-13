import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { PROCEDURE_MANAGER_ROLES } from '#lib/features/procedure/constants.ts';
import {
	procedureIdSchema,
	procedureListQuerySchema,
	procedureSchema,
	procedureStatusSchema
} from '#lib/features/procedure/schema.ts';
import {
	createProcedure,
	listProcedurePage,
	setProcedureActive,
	updateProcedure
} from '#lib/features/procedure/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, PROCEDURE_MANAGER_ROLES);
	const { cari } = procedureListQuerySchema.parse(Object.fromEntries(url.searchParams));
	const { paging } = readListQuery(url.searchParams);
	const [result, form] = await Promise.all([
		listProcedurePage({ search: cari, paging }),
		superValidate(zod4(procedureSchema))
	]);
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging, form };
};

export const actions: Actions = {
	tambah: async ({ request, locals }) => {
		const actor = requireRole(locals, PROCEDURE_MANAGER_ROLES);
		const form = await superValidate(request, zod4(procedureSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await createProcedure(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, `Tindakan ${form.data.name} ditambahkan.`);
	},

	ubah: async ({ request, locals }) => {
		const actor = requireRole(locals, PROCEDURE_MANAGER_ROLES);
		const posted = await request.formData();
		const form = await superValidate(posted, zod4(procedureSchema));
		const target = procedureIdSchema.safeParse(Object.fromEntries(posted));
		if (!form.valid || !target.success) return fail(400, { form });

		try {
			await updateProcedure(actor, target.data.procedureId, form.data, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Data tindakan disimpan.');
	},

	ubahStatus: async ({ request, locals }) => {
		const actor = requireRole(locals, PROCEDURE_MANAGER_ROLES);
		const input = procedureStatusSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data status tidak valid.' });

		try {
			await setProcedureActive(actor, input.data.procedureId, input.data.isActive, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: input.data.isActive ? 'Tindakan diaktifkan.' : 'Tindakan dinonaktifkan.' };
	}
};
