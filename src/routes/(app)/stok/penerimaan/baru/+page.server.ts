import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { listItemOptions } from '#lib/features/catalog/service.server.ts';
import { RECEIPT_RECORDER_ROLES } from '#lib/features/purchasing/constants.ts';
import { receiptSchema } from '#lib/features/purchasing/schema.ts';
import { createReceipt, listSuppliers } from '#lib/features/purchasing/service.server.ts';
import { todayInJakarta } from '#lib/dates.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { CreatedDocument } from '#lib/server/document-number.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

const EMPTY_LINE = {
	itemId: 0,
	itemUnitId: 0,
	qty: 1,
	expiresOn: ''
};

export const load: PageServerLoad = async ({ locals }) => {
	requireRole(locals, RECEIPT_RECORDER_ROLES);
	const [suppliers, items, form] = await Promise.all([
		listSuppliers({ activeOnly: true }),
		listItemOptions(),
		superValidate({ receivedOn: todayInJakarta(), lines: [EMPTY_LINE] }, zod4(receiptSchema), {
			errors: false
		})
	]);
	return { suppliers, items, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, RECEIPT_RECORDER_ROLES);
		const form = await superValidate(request, zod4(receiptSchema));
		if (!form.valid) return fail(400, { form });

		let receipt: CreatedDocument;
		try {
			receipt = await createReceipt(actor, form.data);
		} catch (cause) {
			return formFailure(form, cause);
		}
		redirect(303, `/stok/penerimaan/${receipt.number}`);
	}
};
