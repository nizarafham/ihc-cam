import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { LEDGER_TXN_TYPE, STOCK_MANAGER_ROLES } from '#lib/features/inventory/constants.ts';
import {
	ADJUSTMENT_DIRECTION,
	adjustmentContextQuerySchema,
	adjustmentSchema
} from '#lib/features/inventory/schema.ts';
import { getAdjustmentContext, postAdjustment } from '#lib/features/inventory/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

// Langkah 1 (GET): pilih lokasi dan item. Langkah 2 (POST): catat stok awal atau penyesuaian (D-58).
export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, STOCK_MANAGER_ROLES);
	// Semua field opsional dengan .catch, jadi parse tidak pernah gagal.
	const query = adjustmentContextQuerySchema.parse(Object.fromEntries(url.searchParams));
	const context = await withHttpErrors(() =>
		getAdjustmentContext(actor, { locationId: query.lokasi, itemId: query.item })
	);
	const { location, item } = context;
	const form =
		location && item
			? await superValidate(
					{
						locationId: location.id,
						itemId: item.id,
						txnType: LEDGER_TXN_TYPE.ADJUSTMENT,
						direction: ADJUSTMENT_DIRECTION.IN,
						itemUnitId: item.units.find((unit) => unit.factor === 1)?.id
					},
					zod4(adjustmentSchema),
					{ errors: false }
				)
			: null;
	return { ...context, form };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const actor = requireRole(locals, STOCK_MANAGER_ROLES);
		const form = await superValidate(request, zod4(adjustmentSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await postAdjustment(actor, form.data);
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Pergerakan stok dicatat.');
	}
};
