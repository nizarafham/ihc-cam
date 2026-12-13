import { z } from 'zod';
import { isoDate } from '#lib/dates.ts';
import { LETTER_TYPE } from './constants.ts';

const requiredText = (error: string) => z.string().trim().min(1, { error }).max(2000);

// Perawat punya hak yang sama dengan dokter (D-69), jadi pembuat surat belum tentu dokternya.
const doctorName = z.string().trim().min(1, { error: 'Nama dokter wajib diisi.' }).max(255);

// Surat sakit tidak memuat diagnosis, karena dibaca perusahaan (D-66).
export const sickLeaveSchema = z
	.object({
		restFrom: isoDate,
		restUntil: isoDate,
		note: z.string().trim().max(500).default(''),
		doctorName
	})
	.refine((value) => value.restUntil >= value.restFrom, {
		path: ['restUntil'],
		error: 'Tanggal selesai tidak boleh sebelum tanggal mulai.'
	});

export const referralSchema = z.object({
	referredTo: requiredText('Tujuan rujukan wajib diisi.'),
	reason: requiredText('Alasan rujukan wajib diisi.'),
	history: requiredText('Riwayat wajib diisi.'),
	findings: requiredText('Hasil pemeriksaan wajib diisi.'),
	treatment: z.string().trim().max(2000).default(''),
	doctorName
});

export const voidLetterSchema = z.object({
	letterId: z.coerce.number().int().positive(),
	reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
});

const letterHeader = {
	clinicName: z.string(),
	companyName: z.string(),
	doctorName: z.string(),
	issuedOn: z.string(),
	patient: z.object({
		name: z.string(),
		employeeNumber: z.string().nullable(),
		birthDate: z.string(),
		sex: z.string(),
		department: z.string().nullable()
	})
};

// Isi surat seperti saat dibuat. Perubahan biodata atau SOAP tidak mengubah surat lama.
export const letterContentSchema = z.discriminatedUnion('type', [
	z.object({
		type: z.literal(LETTER_TYPE.SICK_LEAVE),
		...letterHeader,
		restFrom: z.string(),
		restUntil: z.string(),
		restDays: z.number(),
		note: z.string().nullable()
	}),
	z.object({
		type: z.literal(LETTER_TYPE.REFERRAL),
		...letterHeader,
		referredTo: z.string(),
		reason: z.string(),
		history: z.string(),
		findings: z.string(),
		treatment: z.string().nullable(),
		diagnoses: z.array(z.object({ kind: z.string(), icd10Code: z.string(), name: z.string() }))
	})
]);

export type SickLeaveInput = z.infer<typeof sickLeaveSchema>;
export type ReferralInput = z.infer<typeof referralSchema>;
export type LetterContent = z.infer<typeof letterContentSchema>;
