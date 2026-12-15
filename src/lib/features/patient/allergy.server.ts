// Alergi melekat di pasien, jadi terlihat di setiap kunjungan dan saat memberi obat (D-84).
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { Tx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { ALLERGY_STATUS, AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';
import type { AllergyInput } from './schema.ts';
import { lockPatient } from './service.server.ts';

// Penyebab hanya disimpan jika pasien memang punya alergi.
export function allergyValues({ allergyStatus, allergies }: AllergyInput) {
	return {
		allergyStatus,
		allergies: allergyStatus === ALLERGY_STATUS.KNOWN ? allergies : null
	};
}

// Dipanggil juga saat asesmen disimpan, di transaksi yang sama.
export async function saveAllergy(
	tx: Tx,
	actor: Actor,
	patientId: number,
	input: AllergyInput,
	context: RequestContext
): Promise<void> {
	const patient = await lockPatient(tx, actor, patientId);
	const before = { allergyStatus: patient.allergyStatus, allergies: patient.allergies };
	const after = allergyValues(input);
	if (before.allergyStatus === after.allergyStatus && before.allergies === after.allergies) return;

	await repository.updateAllergy(tx, patientId, after, actor.userId);
	await recordAudit(tx, {
		...auditActor(actor, context),
		action: AUDIT_ACTION.PATIENT_ALLERGY_UPDATED,
		entityType: AUDIT_ENTITY.PATIENT,
		entityId: String(patientId),
		companyId: patient.companyId,
		patientId: String(patientId),
		before,
		after
	});
}

export async function updateAllergy(
	actor: Actor,
	patientId: number,
	input: AllergyInput,
	context: RequestContext
): Promise<void> {
	await db.transaction((tx) => saveAllergy(tx, actor, patientId, input, context));
}
