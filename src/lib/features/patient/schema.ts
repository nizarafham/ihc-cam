import { z } from 'zod';
import { isoDate, todayInJakarta } from '#lib/dates.ts';
import { ALLERGY_STATUS, SEX } from './constants.ts';

const OLDEST_BIRTH_DATE = '1900-01-01';

const birthDate = isoDate.refine(
	(value) => value >= OLDEST_BIRTH_DATE && value <= todayInJakarta(),
	{ error: 'Tanggal lahir tidak masuk akal.' }
);

// Biodata yang disimpan IHC (D-59). NIK boleh kosong untuk tamu dan kontraktor.
export const patientUpdateSchema = z.object({
	employeeNumber: z.string().trim().max(64).default(''),
	name: z.string().trim().toUpperCase().min(1, { error: 'Nama wajib diisi.' }).max(255),
	birthDate,
	sex: z.enum([SEX.MALE, SEX.FEMALE], { error: 'Pilih jenis kelamin.' }),
	department: z.string().trim().max(255).default(''),
	jobTitle: z.string().trim().max(255).default(''),
	workLocation: z.string().trim().max(255).default(''),
	email: z
		.union([z.literal(''), z.email({ error: 'Email tidak valid.' }).max(255).toLowerCase()], {
			error: 'Email tidak valid.'
		})
		.default(''),
	phone: z.string().trim().max(32).default(''),
	address: z.string().trim().max(500).default('')
});

export const patientSchema = patientUpdateSchema.extend({
	companyId: z.string().min(1, { error: 'Pilih IHC.' }).max(64),
	// Nama dan tanggal lahir yang sama dengan pasien lain harus dikonfirmasi petugas.
	confirmDuplicate: z.boolean().default(false)
});

// Dipakai form asesmen dan halaman pasien (D-84).
export const allergyShape = {
	allergyStatus: z
		.enum([ALLERGY_STATUS.UNKNOWN, ALLERGY_STATUS.NONE, ALLERGY_STATUS.KNOWN])
		.default(ALLERGY_STATUS.UNKNOWN),
	allergies: z.string().trim().max(500).default('')
};

export function requireAllergyDetail(
	value: { allergyStatus: string; allergies: string },
	ctx: z.RefinementCtx
) {
	if (value.allergyStatus !== ALLERGY_STATUS.KNOWN || value.allergies) return;
	ctx.addIssue({
		code: 'custom',
		path: ['allergies'],
		message: 'Tulis obat atau bahan penyebab alerginya.'
	});
}

export const allergySchema = z.object(allergyShape).superRefine(requireAllergyDetail);

// Pasien yang dipindahkan dari perusahaan lain ke perusahaan di form (D-70).
export const patientTransferSchema = z.object({
	transferPatientId: z.coerce.number().int().positive()
});

export const patientSearchQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch('')
});

export type PatientUpdateInput = z.infer<typeof patientUpdateSchema>;
export type PatientInput = z.infer<typeof patientSchema>;
export type AllergyInput = z.infer<typeof allergySchema>;
