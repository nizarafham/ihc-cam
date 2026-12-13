import { z } from 'zod';
import { WAREHOUSE_CODE } from '#lib/features/inventory/constants.ts';
import { ROLE_SCOPE_KIND, ROLES, SCOPE_KIND, type Role } from './constants.ts';

const roleField = z.enum(ROLES as [Role, ...Role[]], { error: 'Pilih role.' });
const companyIdField = z.string().trim().max(64);

const requiresCompany = (role: Role) => ROLE_SCOPE_KIND[role] === SCOPE_KIND.COMPANY;

const accessShape = { role: roleField, companyId: companyIdField.default('') };

function companyRequiredForScopedRole(
	value: { role: Role; companyId: string },
	ctx: z.RefinementCtx
) {
	if (requiresCompany(value.role) && !value.companyId) {
		ctx.addIssue({
			code: 'custom',
			path: ['companyId'],
			message: 'Pilih perusahaan untuk role ini.'
		});
	}
}

export const loginSchema = z.object({
	email: z.email({ error: 'Email tidak valid.' }),
	password: z.string().min(1, { error: 'Password wajib diisi.' })
});

export const createUserSchema = z
	.object({
		name: z.string().trim().min(1, { error: 'Nama wajib diisi.' }).max(255),
		email: z.email({ error: 'Email tidak valid.' }).max(255),
		password: z.string().min(12, { error: 'Password minimal 12 karakter.' }).max(128),
		...accessShape
	})
	.superRefine(companyRequiredForScopedRole);

export const accessSchema = z.object(accessShape).superRefine(companyRequiredForScopedRole);

export const clinicSchema = z.object({
	companyId: companyIdField.min(1, { error: 'ID perusahaan wajib diisi.' }),
	companyName: z.string().trim().min(1, { error: 'Nama perusahaan wajib diisi.' }).max(255),
	name: z.string().trim().min(1, { error: 'Nama klinik wajib diisi.' }).max(255),
	code: z
		.string()
		.trim()
		.toUpperCase()
		.regex(/^[A-Z0-9]{2,10}$/, { error: 'Kode 2 sampai 10 huruf atau angka, tanpa spasi.' })
		.refine((code) => code !== WAREHOUSE_CODE, {
			error: `Kode ${WAREHOUSE_CODE} dipakai gudang farmasi.`
		})
});

export const clinicStatusSchema = z.object({
	clinicId: z.coerce.number().int().positive(),
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const userListQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch('')
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type AccessInput = z.infer<typeof accessSchema>;
export type ClinicInput = z.infer<typeof clinicSchema>;
