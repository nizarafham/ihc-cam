import { z } from 'zod';
import { readListQuery } from '#lib/list-query.ts';

const search = z.string().trim().max(100).default('').catch('');
const companyParam = z.string().trim().max(64).default('').catch('');

export const employeeListQuerySchema = z.object({ cari: search, perusahaan: companyParam });

export const employeeQuerySchema = z.object({
	nik: z.string().trim().min(1).max(64),
	perusahaan: companyParam
});

// registration_id medicalcitra (D-82).
export const mcuRegistrationIdSchema = z
	.string()
	.trim()
	.regex(/^\d{1,18}$/);

export const visitListQuerySchema = z.object({ cari: search });

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readEmployeeListQuery(params: URLSearchParams) {
	const query = employeeListQuerySchema.parse(Object.fromEntries(params));
	// API medicalcitra paling banyak 100 baris per halaman, jadi tanpa pilihan "Semua".
	const { paging } = readListQuery(params, undefined, { allowAll: false });
	return { companyId: query.perusahaan, search: query.cari, paging };
}

export function readPicVisitQuery(params: URLSearchParams) {
	const query = visitListQuerySchema.parse(Object.fromEntries(params));
	return { ...readListQuery(params), search: query.cari };
}
