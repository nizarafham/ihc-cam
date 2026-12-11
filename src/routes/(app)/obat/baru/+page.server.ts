import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { CATALOG_MANAGER_ROLES, ITEM_TYPE } from '#lib/features/catalog/constants.ts';
import { itemSchema } from '#lib/features/catalog/schema.ts';
import { createItem, listUnits } from '#lib/features/catalog/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireRole(locals, CATALOG_MANAGER_ROLES);
	const [units, form] = await Promise.all([
		listUnits({ activeOnly: true }),
		superValidate({ itemType: ITEM_TYPE.MEDICATION }, zod4(itemSchema), { errors: false })
	]);
	return { units, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const form = await superValidate(request, zod4(itemSchema));
		if (!form.valid) return fail(400, { form });

		let itemId: number;
		try {
			itemId = await createItem(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		redirect(303, `/obat/${itemId}`);
	}
};
