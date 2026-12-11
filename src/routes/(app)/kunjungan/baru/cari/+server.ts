import { json } from '@sveltejs/kit';
import { searchPatientsForVisit } from '#lib/features/encounter/service.server.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import { patientSearchQuerySchema } from '#lib/features/patient/schema.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { RequestHandler } from './$types';

// Isi dropdown pencarian pasien.
export const GET: RequestHandler = async ({ locals, url }) => {
	const actor = requireRole(locals, CLINICAL_ROLES);
	const { cari } = patientSearchQuerySchema.parse(Object.fromEntries(url.searchParams));
	return json(await searchPatientsForVisit(actor, cari));
};
