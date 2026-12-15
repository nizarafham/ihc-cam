import { fail, redirect } from '@sveltejs/kit';
import { superValidate, type SuperValidated } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { startVisitSchema } from '#lib/features/encounter/schema.ts';
import {
	registerAndStartVisit,
	startVisit,
	transferAndStartVisit
} from '#lib/features/encounter/service.server.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import {
	patientSchema,
	patientTransferSchema,
	type PatientInput
} from '#lib/features/patient/schema.ts';
import { DuplicatePatientError } from '#lib/features/patient/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { CreatedDocument } from '#lib/server/document-number.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

// Pasien yang mirip ditampilkan supaya petugas memilih, memindahkan, atau mengonfirmasi orang baru.
function registrationFailure(form: SuperValidated<PatientInput>, cause: unknown) {
	if (!(cause instanceof DuplicatePatientError)) return formFailure(form, cause);
	return fail(409, {
		form,
		duplicates: {
			text: cause.userMessage,
			patients: cause.patients,
			canConfirm: cause.canConfirm,
			others: cause.others
		}
	});
}

export const load: PageServerLoad = async ({ locals }) => {
	const actor = requireRole(locals, CLINICAL_ROLES);
	const companies = await listCompanyOptions(actor);
	const onlyCompany = companies.length === 1 ? companies[0] : undefined;
	const form = await superValidate(
		// Jenis kelamin sengaja kosong supaya petugas memilih sendiri.
		{ companyId: onlyCompany?.companyId ?? '', sex: '' as PatientInput['sex'] },
		zod4(patientSchema),
		{ errors: false }
	);
	return { companies, form };
};

export const actions: Actions = {
	mulai: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const input = startVisitSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Pilih pasien dulu.' });

		let visit: CreatedDocument;
		try {
			visit = await startVisit(actor, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		redirect(303, `/kunjungan/${visit.number}`);
	},

	daftar: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const form = await superValidate(request, zod4(patientSchema));
		if (!form.valid) return fail(400, { form });

		let visit: CreatedDocument;
		try {
			visit = await registerAndStartVisit(actor, form.data, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return registrationFailure(form, cause);
		}
		redirect(303, `/kunjungan/${visit.number}`);
	},

	// Orang yang sama dari perusahaan lain: dipindahkan dengan NIK dan data pekerjaan dari form (D-70).
	pindah: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const formData = await request.formData();
		const form = await superValidate(formData, zod4(patientSchema));
		const target = patientTransferSchema.safeParse(Object.fromEntries(formData));
		if (!form.valid || !target.success) return fail(400, { form });

		let visit: CreatedDocument;
		try {
			visit = await transferAndStartVisit(actor, target.data.transferPatientId, form.data, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return registrationFailure(form, cause);
		}
		redirect(303, `/kunjungan/${visit.number}`);
	}
};
