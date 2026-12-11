import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { lockEncounter, requirePermission } from './access.server.ts';
import { auditEncounter } from './audit-trail.server.ts';
import { AUDIT_ACTION } from './constants.ts';
import * as repository from './repository.server.ts';
import type { SoapInput } from './schema.ts';

export async function listIcd10Codes() {
	return repository.listIcd10Codes(db);
}

// Dipakai surat rujukan di dalam transaksinya.
export async function listEncounterDiagnoses(dbOrTx: DbOrTx, encounterId: number) {
	return repository.listDiagnoses(dbOrTx, encounterId);
}

export async function saveSoap(
	actor: Actor,
	encounterId: number,
	input: SoapInput,
	context: RequestContext
): Promise<void> {
	const { diagnoses: diagnosisInput, ...soap } = input;
	await db.transaction(async (tx) => {
		const encounter = await lockEncounter(tx, actor, encounterId);
		requirePermission(encounter, 'canExamine');

		const [previousSoap, previousDiagnoses, knownCodes] = await Promise.all([
			repository.findSoap(tx, encounterId),
			repository.listDiagnoses(tx, encounterId),
			repository.listIcd10Codes(
				tx,
				diagnosisInput.map((row) => row.icd10Code)
			)
		]);
		// Nama untuk kode yang ada di daftar selalu diambil dari daftar.
		const nameByCode = new Map(knownCodes.map((row) => [row.code, row.name]));
		const diagnoses = diagnosisInput.map((row) => ({
			...row,
			name: nameByCode.get(row.icd10Code) ?? row.name
		}));

		await repository.saveSoap(tx, encounterId, {
			...soap,
			updatedBy: actor.userId,
			updatedAt: new Date()
		});
		await repository.replaceDiagnoses(tx, encounterId, diagnoses);
		await auditEncounter(tx, actor, context, encounter, {
			action: AUDIT_ACTION.SOAP_SAVED,
			before: previousSoap ? { ...previousSoap, diagnoses: previousDiagnoses } : null,
			after: { ...soap, diagnoses }
		});
	});
}
