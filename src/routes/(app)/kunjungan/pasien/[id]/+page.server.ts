import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { listPatientVisits } from '#lib/features/encounter/service.server.ts';
import { updateAllergy } from '#lib/features/patient/allergy.server.ts';
import {
	CLINICAL_ROLES,
	RECORD_VIEWER_ROLES,
	type AllergyStatus,
	type Sex
} from '#lib/features/patient/constants.ts';
import { allergySchema, patientSchema } from '#lib/features/patient/schema.ts';
import {
	getPatient,
	listPatientTransfers,
	updatePatient
} from '#lib/features/patient/service.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import { idParam } from '#lib/server/params.ts';
import type { Actions, PageServerLoad } from './$types';

const ALLERGY_FORM = { id: 'alergi', errors: false };

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const patientId = idParam(params.id);
	const query = readListQuery(url.searchParams);
	const patient = await withHttpErrors(() =>
		getPatient(actor, patientId, { requestId: locals.requestId })
	);
	const [history, transfers, form, allergyForm] = await Promise.all([
		listPatientVisits(actor, patientId, query),
		listPatientTransfers(actor, patientId),
		superValidate(
			{
				...patient,
				employeeNumber: patient.employeeNumber ?? '',
				sex: patient.sex as Sex,
				department: patient.department ?? '',
				jobTitle: patient.jobTitle ?? '',
				workLocation: patient.workLocation ?? '',
				email: patient.email ?? '',
				phone: patient.phone ?? '',
				address: patient.address ?? ''
			},
			zod4(patientSchema),
			{ errors: false }
		),
		superValidate(
			{
				allergyStatus: patient.allergyStatus as AllergyStatus,
				allergies: patient.allergies ?? ''
			},
			zod4(allergySchema),
			ALLERGY_FORM
		)
	]);
	redirectPastLastPage(url, history.total, query.paging);
	return { patient, history, transfers, paging: query.paging, form, allergyForm };
};

export const actions: Actions = {
	simpan: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const patientId = idParam(params.id);
		const form = await superValidate(request, zod4(patientSchema));
		if (!form.valid) return fail(400, { form });

		try {
			await updatePatient(actor, patientId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Biodata disimpan.');
	},

	alergi: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const patientId = idParam(params.id);
		const form = await superValidate(request, zod4(allergySchema), { id: ALLERGY_FORM.id });
		if (!form.valid) return fail(400, { form });

		try {
			await updateAllergy(actor, patientId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Alergi disimpan.');
	}
};
