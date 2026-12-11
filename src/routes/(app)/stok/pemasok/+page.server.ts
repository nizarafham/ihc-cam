import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { SUPPLIER_MANAGER_ROLES } from '#lib/features/purchasing/constants.ts';
import { supplierSchema } from '#lib/features/purchasing/schema.ts';
import { createSupplier, listSupplierPage } from '#lib/features/purchasing/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireRole(locals, SUPPLIER_MANAGER_ROLES);
	const { paging } = readListQuery(url.searchParams);
	const [result, form] = await Promise.all([
		listSupplierPage(paging),
		superValidate(zod4(supplierSchema))
	]);
	redirectPastLastPage(url, result.total, paging);
	return { ...result, paging, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, SUPPLIER_MANAGER_ROLES);
		const form = await superValidate(request, zod4(supplierSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await createSupplier(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, `Pemasok ${form.data.name} ditambahkan.`);
	}
};
