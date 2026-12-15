import { superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import { todayInJakarta } from '#lib/dates.ts';
import { dispenseSchema } from '#lib/features/dispensing/schema.ts';
import type { listDispensings } from '#lib/features/dispensing/service.server.ts';
import {
	addendumSchema,
	assessmentSchema,
	finishSchema,
	fitnessSchema,
	progressNoteSchema,
	soapSchema,
	type AssessmentInput,
	type DiagnosisInput,
	type FinishInput,
	type FitnessInput,
	type SoapInput
} from '#lib/features/encounter/schema.ts';
import type { getEncounter } from '#lib/features/encounter/service.server.ts';
import { ALLERGY_STATUS, type AllergyStatus } from '#lib/features/patient/constants.ts';
import type { AllergyInput } from '#lib/features/patient/schema.ts';
import { referralDraft } from '#lib/features/letter/referral-draft.ts';
import { referralSchema, sickLeaveSchema } from '#lib/features/letter/schema.ts';
import { performProcedureSchema } from '#lib/features/procedure/schema.ts';

type Detail = Awaited<ReturnType<typeof getEncounter>>;
type Dispensings = Awaited<ReturnType<typeof listDispensings>>;

// Kolom desimal dibaca dari DB sebagai teks, sedangkan form memakai angka.
const toNumber = (value: string | null) => (value === null ? null : Number(value));

// Alergi diisi dari data pasien, jadi perawat hanya memastikan dan tidak menulis ulang (D-84).
function allergyOf({ allergy }: Detail): AllergyInput {
	return {
		allergyStatus: (allergy?.allergyStatus ?? ALLERGY_STATUS.UNKNOWN) as AllergyStatus,
		allergies: allergy?.allergies ?? ''
	};
}

function assessmentValues(detail: Detail): Partial<AssessmentInput> {
	const { assessment } = detail;
	// Triase sengaja kosong supaya perawat memilih sendiri, bukan hijau otomatis.
	if (!assessment) return { triage: '' as AssessmentInput['triage'], ...allergyOf(detail) };
	return {
		...assessment,
		...allergyOf(detail),
		triage: assessment.triage as AssessmentInput['triage'],
		history: assessment.history ?? '',
		routineMedication: assessment.routineMedication ?? '',
		workRisk: assessment.workRisk ?? '',
		temperature: toNumber(assessment.temperature),
		weightKg: toNumber(assessment.weightKg),
		heightCm: toNumber(assessment.heightCm)
	};
}

function soapValues({ soap, diagnoses }: Detail): Partial<SoapInput> {
	return {
		...soap,
		workRelatedness: soap?.workRelatedness as SoapInput['workRelatedness'] | undefined,
		diagnoses: diagnoses.map(({ kind, icd10Code, name }) => ({
			kind: kind as DiagnosisInput['kind'],
			icd10Code,
			name
		}))
	};
}

// Form yang tidak boleh dipakai user ini bernilai null, jadi tidak tampil di halaman.
export async function visitForms(detail: Detail, dispensings: Dispensings) {
	const { permissions } = detail;
	const today = todayInJakarta();
	const [
		assessment,
		soap,
		finish,
		note,
		addendum,
		dispense,
		procedure,
		fitness,
		sickLeave,
		referral
	] = await Promise.all([
		permissions.canEditAssessment
			? superValidate(assessmentValues(detail), zod4(assessmentSchema), {
					id: 'asesmen',
					errors: false
				})
			: null,
		permissions.canExamine
			? superValidate(soapValues(detail), zod4(soapSchema), { id: 'soap', errors: false })
			: null,
		permissions.canFinish
			? superValidate({ outcome: '' as FinishInput['outcome'] }, zod4(finishSchema), {
					id: 'selesai',
					errors: false
				})
			: null,
		permissions.canCare ? superValidate(zod4(progressNoteSchema), { id: 'catatan' }) : null,
		permissions.canAddendum ? superValidate(zod4(addendumSchema), { id: 'addendum' }) : null,
		permissions.canCare ? superValidate(zod4(dispenseSchema), { id: 'obat' }) : null,
		permissions.canCare ? superValidate(zod4(performProcedureSchema), { id: 'tindakan' }) : null,
		permissions.canExamine
			? superValidate({ statusAfter: '' as FitnessInput['statusAfter'] }, zod4(fitnessSchema), {
					id: 'kelayakan',
					errors: false
				})
			: null,
		permissions.canIssueLetter
			? superValidate({ restFrom: today, restUntil: today }, zod4(sickLeaveSchema), {
					id: 'suratSakit',
					errors: false
				})
			: null,
		permissions.canIssueLetter
			? superValidate(referralDraft({ soap: detail.soap, dispensings }), zod4(referralSchema), {
					id: 'suratRujukan',
					errors: false
				})
			: null
	]);
	return {
		assessment,
		soap,
		finish,
		note,
		addendum,
		dispense,
		procedure,
		fitness,
		sickLeave,
		referral
	};
}
