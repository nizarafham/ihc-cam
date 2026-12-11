import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { CATALOG_MANAGER_ROLES } from '#lib/features/catalog/constants.ts';
import { unitSchema, unitStatusSchema } from '#lib/features/catalog/schema.ts';
import { createUnit, listUnitPage, setUnitActive } from '#lib/features/catalog/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, CATALOG_MANAGER_ROLES);
	const { paging } = readListQuery(url.searchParams);
	const [result, form] = await Promise.all([listUnitPage(paging), superValidate(zod4(unitSchema))]);
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging, form };
};

export const actions: Actions = {
	tambah: async ({ request, locals }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const form = await superValidate(request, zod4(unitSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await createUnit(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, `Satuan ${form.data.name} ditambahkan.`);
	},

	ubahStatus: async ({ request, locals }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const input = unitStatusSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data status tidak valid.' });

		try {
			await setUnitActive(actor, input.data.unitId, input.data.isActive, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: input.data.isActive ? 'Satuan diaktifkan.' : 'Satuan dinonaktifkan.' };
	}
};
