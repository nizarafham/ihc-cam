import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

const optionalUrl = z
	.string()
	.optional()
	.transform((value) => (value ? value : undefined))
	.pipe(z.url().optional());

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Koneksi MySQL.',
		schema: z.string().min(1)
	},
	BETTER_AUTH_SECRET: {
		description: 'Secret sesi Better Auth. Minimal 32 karakter acak.',
		schema: z.string().min(32)
	},
	BETTER_AUTH_URL: {
		description: 'URL aplikasi, misalnya `http://localhost:5173`.',
		schema: z.url()
	},
	MEDICALCITRA_MODE: {
		description: '`mock` atau `live`.',
		schema: z.enum(['mock', 'live'])
	},
	MEDICALCITRA_API_URL: {
		description: 'URL API ringkasan medicalcitra (D-38). Wajib jika mode `live`.',
		schema: optionalUrl
	},
	MEDICALCITRA_API_KEY: {
		description: 'Kunci API server-ke-server. Wajib jika mode `live`.',
		schema: z
			.string()
			.optional()
			.transform((value) => (value ? value : undefined))
	}
});
