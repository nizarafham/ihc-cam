import { z } from 'zod';

const search = z.string().trim().max(100).default('').catch('');
const companyParam = z.string().trim().max(64).default('').catch('');

export const employeeListQuerySchema = z.object({ cari: search, perusahaan: companyParam });

export const employeeQuerySchema = z.object({
	nik: z.string().trim().min(1).max(64),
	perusahaan: companyParam
});

// patient_id medicalcitra.
export const mcuPatientIdSchema = z.string().trim().min(1).max(64);

export const visitListQuerySchema = z.object({ cari: search });
