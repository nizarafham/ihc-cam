import { fail } from '@sveltejs/kit';
import { companyPriceSchema } from '#lib/features/catalog/schema.ts';
import { PROCEDURE_MANAGER_ROLES } from '#lib/features/procedure/constants.ts';
import { listProcedurePrices, setProcedurePrice } from '#lib/features/procedure/price.server.ts';
import { getProcedure } from '#lib/features/procedure/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { noticeFailure } from '#lib/server/form-failure.ts';
import { idParam } from '#lib/server/params.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, PROCEDURE_MANAGER_ROLES);
	const procedureId = idParam(params.id);
	const [procedure, prices] = await Promise.all([
		withHttpErrors(() => getProcedure(procedureId)),
		listProcedurePrices(actor, procedureId)
	]);
	return { procedure, prices };
};

export const actions: Actions = {
	harga: async ({ request, locals, params }) => {
		const actor = requireRole(locals, PROCEDURE_MANAGER_ROLES);
		const procedureId = idParam(params.id);
		const input = companyPriceSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Harga harus angka 0 atau lebih.' });

		try {
			await setProcedurePrice(actor, procedureId, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Harga disimpan.' };
	}
};
