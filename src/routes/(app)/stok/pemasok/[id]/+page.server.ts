import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { SUPPLIER_MANAGER_ROLES } from '#lib/features/purchasing/constants.ts';
import { supplierSchema, supplierStatusSchema } from '#lib/features/purchasing/schema.ts';
import {
	getSupplier,
	setSupplierActive,
	updateSupplier
} from '#lib/features/purchasing/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import { idParam } from '#lib/server/params.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireRole(locals, SUPPLIER_MANAGER_ROLES);
	const supplier = await withHttpErrors(() => getSupplier(idParam(params.id)));
	const form = await superValidate(
		{ name: supplier.name, phone: supplier.phone ?? '', address: supplier.address ?? '' },
		zod4(supplierSchema)
	);
	return { supplier, form };
};

export const actions: Actions = {
	simpan: async ({ request, locals, params }) => {
		const actor = requireRole(locals, SUPPLIER_MANAGER_ROLES);
		const supplierId = idParam(params.id);
		const form = await superValidate(request, zod4(supplierSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await updateSupplier(actor, supplierId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Data pemasok disimpan.');
	},

	ubahStatus: async ({ request, locals, params }) => {
		const actor = requireRole(locals, SUPPLIER_MANAGER_ROLES);
		const supplierId = idParam(params.id);
		const input = supplierStatusSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data status tidak valid.' });

		try {
			await setSupplierActive(actor, supplierId, input.data.isActive, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: input.data.isActive ? 'Pemasok diaktifkan.' : 'Pemasok dinonaktifkan.' };
	}
};
