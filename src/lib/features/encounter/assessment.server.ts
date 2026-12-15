import { allergyValues, saveAllergy } from '#lib/features/patient/allergy.server.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { lockEncounter, requirePermission } from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import { AUDIT_ACTION } from './constants.ts';
import * as repository from './repository.server.ts';
import type { AssessmentValues } from './repository.server.ts';
import type { AssessmentInput } from './schema.ts';

// Kolom decimal dikirim sebagai string dengan satu angka desimal, sesuai skala kolomnya.
const toDecimal = (value: number | null) => (value === null ? null : value.toFixed(1));

function toValues(input: AssessmentInput): AssessmentValues {
	return {
		...input,
		history: input.history || null,
		...allergyValues(input),
		routineMedication: input.routineMedication || null,
		workRisk: input.workRisk || null,
		temperature: toDecimal(input.temperature),
		weightKg: toDecimal(input.weightKg),
		heightCm: toDecimal(input.heightCm)
	};
}

// Nilai lama dan baru tercatat di audit, termasuk saat dokter yang mengubahnya (D-60).
export async function saveAssessment(
	actor: Actor,
	encounterId: number,
	input: AssessmentInput,
	context: RequestContext
): Promise<void> {
	const values = toValues(input);
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canEditAssessment');
		await saveAllergy(tx, actor, encounter.patientId, input, context);
		const before = await repository.findAssessment(tx, encounterId);
		await repository.saveAssessment(tx, encounterId, {
			...values,
			updatedBy: actor.userId,
			updatedAt: new Date()
		});
		await auditEncounter(tx, actor, context, encounter, {
			action: AUDIT_ACTION.ASSESSMENT_SAVED,
			before,
			after: values
		});
	});
}
