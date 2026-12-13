import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { listItemOptions } from '#lib/features/catalog/service.server.ts';
import { REQUESTER_ROLES } from '#lib/features/stock-request/constants.ts';
import { stockRequestSchema } from '#lib/features/stock-request/schema.ts';
import { createRequest, listRequestLocations } from '#lib/features/stock-request/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { CreatedDocument } from '#lib/server/document-number.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const actor = requireRole(locals, REQUESTER_ROLES);
	const [locations, items] = await Promise.all([listRequestLocations(actor), listItemOptions()]);
	const form = await superValidate(
		{
			locationId: locations.length === 1 ? locations[0]?.id : undefined,
			lines: [{ itemId: 0, itemUnitId: 0, qty: 1 }]
		},
		zod4(stockRequestSchema),
		{ errors: false }
	);
	return { locations, items, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, REQUESTER_ROLES);
		const form = await superValidate(request, zod4(stockRequestSchema));
		if (!form.valid) return fail(400, { form });

		let created: CreatedDocument;
		try {
			created = await createRequest(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		redirect(303, `/stok/permintaan/${created.number}`);
	}
};
