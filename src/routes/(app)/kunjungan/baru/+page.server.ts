import { fail, redirect } from '@sveltejs/kit';
import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { startVisitSchema } from '#lib/features/encounter/schema.ts';
import {
	registerAndStartVisit,
	searchPatientsForVisit,
	startVisit
} from '#lib/features/encounter/service.server.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import {
	patientSchema,
	patientSearchQuerySchema,
	type PatientInput
} from '#lib/features/patient/schema.ts';
import { DuplicatePatientError } from '#lib/features/patient/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, CLINICAL_ROLES);
	const query = patientSearchQuerySchema.parse(Object.fromEntries(url.searchParams));
	const [patients, companies] = await Promise.all([
		searchPatientsForVisit(actor, query.cari),
		listCompanyOptions(actor)
	]);
	const onlyCompany = companies.length === 1 ? companies[0] : undefined;
	const form = await superValidate(
		// Jenis kelamin sengaja kosong supaya petugas memilih sendiri.
		{ companyId: onlyCompany?.companyId ?? '', sex: '' as PatientInput['sex'] },
		zod4(patientSchema),
		{ errors: false }
	);
	return { patients, companies, search: query.cari, form };
};

export const actions: Actions = {
	mulai: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const input = startVisitSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Pilih pasien dulu.' });

		let encounterId: number;
		try {
			encounterId = await startVisit(actor, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		redirect(303, `/kunjungan/${encounterId}`);
	},

	daftar: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const form = await superValidate(request, zod4(patientSchema));
		if (!form.valid) return fail(400, { form });

		let encounterId: number;
		try {
			encounterId = await registerAndStartVisit(actor, form.data, {
				requestId: locals.requestId
			});
		} catch (cause) {
			if (!(cause instanceof DuplicatePatientError)) return formFailure(form, cause);
			return fail(409, {
				form,
				duplicates: {
					text: cause.userMessage,
					patients: cause.patients,
					canConfirm: cause.canConfirm
				}
			});
		}
		redirect(303, `/kunjungan/${encounterId}`);
	}
};
