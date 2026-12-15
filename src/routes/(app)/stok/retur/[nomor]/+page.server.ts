import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { RECEIVER_ROLES, RETURN_VIEWER_ROLES } from '#lib/features/stock-return/constants.ts';
import { receiveReturnSchema } from '#lib/features/stock-return/schema.ts';
import {
	findReturnId,
	getReturn,
	receiveReturn
} from '#lib/features/stock-return/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, RETURN_VIEWER_ROLES);
	const detail = await withHttpErrors(async () =>
		getReturn(actor, await findReturnId(params.nomor))
	);
	const receiveForm = detail.permissions.canReceive
		? await superValidate(
				{
					lines: detail.lines.map((line) => ({
						lineId: line.id,
						qtyReceivedBase: line.qtySentBase
					}))
				},
				zod4(receiveReturnSchema),
				{ errors: false }
			)
		: null;
	return { ...detail, receiveForm };
};

export const actions: Actions = {
	terima: async ({ request, locals, params }) => {
		const actor = requireRole(locals, RECEIVER_ROLES);
		const returnId = await withHttpErrors(() => findReturnId(params.nomor));
		const form = await superValidate(request, zod4(receiveReturnSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await receiveReturn(actor, returnId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Retur diterima di gudang.');
	}
};
