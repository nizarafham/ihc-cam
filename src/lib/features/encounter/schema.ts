import { z } from 'zod';
import { isoDate, todayInJakarta } from '#lib/dates.ts';
import { allergyShape, requireAllergyDetail } from '#lib/features/patient/schema.ts';
import { ihcFilterSchema, readListQuery } from '#lib/list-query.ts';
import {
	ACTIVE_STATUSES,
	DIAGNOSIS_KIND,
	ENCOUNTER_STATUS,
	ENDED_STATUSES,
	OUTCOME,
	TRIAGE,
	TRIAGE_FILTER_NONE,
	WORK_RELATEDNESS,
	type EncounterStatus
} from './constants.ts';
import { WORK_STATUS } from './fitness.ts';

const shortText = z.string().trim().max(2000).default('');
const longText = z.string().trim().max(10_000).default('');

// Tanda vital boleh kosong: null berarti tidak diukur.
function measurement(min: number, max: number) {
	const error = `Isi angka antara ${min} dan ${max}.`;
	return z.number({ error }).min(min, { error }).max(max, { error }).nullable().default(null);
}

function wholeMeasurement(min: number, max: number) {
	const error = `Isi bilangan bulat antara ${min} dan ${max}.`;
	return z
		.number({ error })
		.int({ error })
		.min(min, { error })
		.max(max, { error })
		.nullable()
		.default(null);
}

export const assessmentSchema = z
	.object({
		triage: z.enum([TRIAGE.GREEN, TRIAGE.YELLOW, TRIAGE.RED], { error: 'Pilih triase.' }),
		chiefComplaint: z.string().trim().min(1, { error: 'Keluhan wajib diisi.' }).max(2000),
		history: shortText,
		...allergyShape,
		routineMedication: shortText,
		workRisk: shortText,
		systolic: wholeMeasurement(40, 300),
		diastolic: wholeMeasurement(20, 200),
		pulse: wholeMeasurement(20, 300),
		respiratoryRate: wholeMeasurement(4, 80),
		temperature: measurement(30, 45),
		oxygenSaturation: wholeMeasurement(40, 100),
		weightKg: measurement(1, 400),
		heightCm: measurement(30, 250)
	})
	.superRefine(requireAllergyDetail);

// Kode di luar daftar tetap boleh asalkan bentuknya kode ICD-10 (D-63).
export const icd10Code = z
	.string()
	.trim()
	.toUpperCase()
	.regex(/^[A-Z]\d{2}(\.\d{1,2})?$/, { error: 'Kode ICD-10 tidak valid. Contoh: J06.9' });

export const diagnosisSchema = z.object({
	kind: z.enum([DIAGNOSIS_KIND.PRIMARY, DIAGNOSIS_KIND.SECONDARY]),
	icd10Code,
	name: z.string().trim().min(1, { error: 'Nama diagnosis wajib diisi.' }).max(255)
});

// Boleh disimpan sebagian selama pemeriksaan. Kelengkapannya dicek saat kunjungan diselesaikan.
export const soapSchema = z.object({
	subjective: longText,
	objective: longText,
	assessment: longText,
	plan: longText,
	workRelatedness: z
		.enum([WORK_RELATEDNESS.UNDETERMINED, WORK_RELATEDNESS.RELATED, WORK_RELATEDNESS.NOT_RELATED])
		.default(WORK_RELATEDNESS.UNDETERMINED),
	diagnoses: z
		.array(diagnosisSchema)
		.max(20)
		.superRefine((diagnoses, ctx) => {
			const primaryCount = diagnoses.filter((row) => row.kind === DIAGNOSIS_KIND.PRIMARY).length;
			if (primaryCount > 1) {
				ctx.addIssue({ code: 'custom', message: 'Diagnosis utama hanya boleh satu.' });
			}
			if (new Set(diagnoses.map((row) => row.icd10Code)).size !== diagnoses.length) {
				ctx.addIssue({ code: 'custom', message: 'Ada kode diagnosis yang sama.' });
			}
		})
		.default([])
});

export const moveSchema = z.object({
	to: z.enum([
		ENCOUNTER_STATUS.IN_NURSING,
		ENCOUNTER_STATUS.WAITING_DOCTOR,
		ENCOUNTER_STATUS.WITH_DOCTOR,
		ENCOUNTER_STATUS.OBSERVATION,
		ENCOUNTER_STATUS.CANCELLED
	]),
	reason: z.string().trim().max(500).default('')
});

export const finishSchema = z
	.object({
		outcome: z.enum([OUTCOME.DISCHARGED, OUTCOME.REFERRED, OUTCOME.CONTROL], {
			error: 'Pilih hasil kunjungan.'
		}),
		closingNote: z.string().trim().min(1, { error: 'Catatan wajib diisi.' }).max(2000),
		dueOn: z.union([z.literal(''), isoDate]).default('')
	})
	.superRefine((value, ctx) => {
		if (value.outcome !== OUTCOME.CONTROL) return;
		if (value.dueOn > todayInJakarta()) return;
		ctx.addIssue({
			code: 'custom',
			path: ['dueOn'],
			message: value.dueOn
				? 'Tanggal kontrol harus setelah hari ini.'
				: 'Tanggal kontrol wajib diisi.'
		});
	});

export const progressNoteSchema = z.object({
	text: z.string().trim().min(1, { error: 'Catatan wajib diisi.' }).max(2000)
});

export const addendumSchema = progressNoteSchema.extend({
	reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
});

export const fitnessSchema = z.object({
	statusAfter: z.enum(
		[WORK_STATUS.FIT, WORK_STATUS.FIT_WITH_RECOMMENDATION, WORK_STATUS.TEMPORARY_UNFIT],
		{ error: 'Pilih status.' }
	),
	reason: z.string().trim().min(1, { error: 'Alasan klinis wajib diisi.' }).max(2000)
});

export const workAccidentSchema = z.object({
	isWorkAccident: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const startVisitSchema = z.object({
	patientId: z.coerce.number().int().positive(),
	followUpId: z.coerce.number().int().positive().optional()
});

export const cancelFollowUpSchema = z.object({
	followUpId: z.coerce.number().int().positive(),
	reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
});

type StatusList = [EncounterStatus, ...EncounterStatus[]];

export const queueQuerySchema = z.object({
	triase: z
		.enum([...Object.values(TRIAGE), TRIAGE_FILTER_NONE])
		.optional()
		.catch(undefined),
	status: z
		.enum(ACTIVE_STATUSES as StatusList)
		.optional()
		.catch(undefined),
	ihc: ihcFilterSchema
});

export const visitHistoryQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch(''),
	status: z
		.enum(ENDED_STATUSES as StatusList)
		.optional()
		.catch(undefined),
	hasil: z.enum(OUTCOME).optional().catch(undefined),
	ihc: ihcFilterSchema
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readQueueQuery(params: URLSearchParams) {
	const query = queueQuerySchema.parse(Object.fromEntries(params));
	return {
		...readListQuery(params),
		status: query.status ?? null,
		triage: query.triase ?? null,
		companyId: query.ihc
	};
}

export function readVisitHistoryQuery(params: URLSearchParams) {
	const query = visitHistoryQuerySchema.parse(Object.fromEntries(params));
	return {
		...readListQuery(params),
		search: query.cari,
		status: query.status ?? null,
		outcome: query.hasil ?? null,
		companyId: query.ihc
	};
}

export type AssessmentInput = z.infer<typeof assessmentSchema>;
export type DiagnosisInput = z.infer<typeof diagnosisSchema>;
export type SoapInput = z.infer<typeof soapSchema>;
export type MoveInput = z.infer<typeof moveSchema>;
export type FinishInput = z.infer<typeof finishSchema>;
export type ProgressNoteInput = z.infer<typeof progressNoteSchema>;
export type AddendumInput = z.infer<typeof addendumSchema>;
export type FitnessInput = z.infer<typeof fitnessSchema>;
