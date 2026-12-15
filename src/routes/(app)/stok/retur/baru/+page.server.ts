import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { SENDER_ROLES } from '#lib/features/stock-return/constants.ts';
import { returnContextQuerySchema, stockReturnSchema } from '#lib/features/stock-return/schema.ts';
import { getReturnContext, sendReturn } from '#lib/features/stock-return/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { CreatedDocument } from '#lib/server/document-number.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

// Langkah 1 (GET): pilih klinik jika lebih dari satu. Langkah 2 (POST): isi jumlah retur per batch.
export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, SENDER_ROLES);
	const query = returnContextQuerySchema.parse(Object.fromEntries(url.searchParams));
	const context = await withHttpErrors(() => getReturnContext(actor, query.lokasi));
	const { location, batches } = context;
	const form = location
		? await superValidate(
				{
					locationId: location.id,
					reason: '',
					lines: batches.map((batch) => ({
						itemId: batch.itemId,
						batchId: batch.batchId,
						qty: 0
					}))
				},
				zod4(stockReturnSchema),
				{ errors: false }
			)
		: null;
	return { ...context, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, SENDER_ROLES);
		const form = await superValidate(request, zod4(stockReturnSchema));
		if (!form.valid) return fail(400, { form });

		let stockReturn: CreatedDocument;
		try {
			stockReturn = await sendReturn(actor, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		redirect(303, `/stok/retur/${stockReturn.number}`);
	}
};
