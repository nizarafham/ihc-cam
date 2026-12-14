import { z } from 'zod';
import { readListQuery } from '#lib/list-query.ts';

export const procedureSchema = z.object({
	code: z.string().trim().min(1, { error: 'Kode wajib diisi.' }).max(32),
	name: z.string().trim().min(1, { error: 'Nama tindakan wajib diisi.' }).max(255)
});

export const procedureIdSchema = z.object({
	procedureId: z.coerce.number().int().positive()
});

export const procedureStatusSchema = procedureIdSchema.extend({
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const performProcedureSchema = z.object({
	procedureId: z.number().int().positive({ error: 'Pilih tindakan.' }),
	qty: z
		.number({ error: 'Isi jumlah.' })
		.int({ error: 'Isi bilangan bulat.' })
		.positive({ error: 'Jumlah harus lebih dari 0.' })
		.max(1000)
		.default(1),
	note: z.string().trim().max(500).default('')
});

export const cancelProcedureSchema = z.object({
	encounterProcedureId: z.coerce.number().int().positive(),
	reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
});

export const procedureListQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch('')
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
export function readProcedureListQuery(params: URLSearchParams) {
	const { cari } = procedureListQuerySchema.parse(Object.fromEntries(params));
	const { paging } = readListQuery(params);
	return { search: cari, paging };
}

export type ProcedureInput = z.infer<typeof procedureSchema>;
export type PerformProcedureInput = z.infer<typeof performProcedureSchema>;
