import { z } from 'zod';
import { readListQuery } from '#lib/list-query.ts';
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

const emailField = z.email({ error: 'Email tidak valid.' }).max(255);
const enteredPassword = z.string().min(1, { error: 'Password wajib diisi.' });
const newPasswordField = z
	.string()
	.min(12, { error: 'Password minimal 12 karakter.' })
	.max(128, { error: 'Password maksimal 128 karakter.' });

export const loginSchema = z.object({ email: emailField, password: enteredPassword });

export const resetPasswordSchema = z.object({ password: newPasswordField });

export const changePasswordSchema = z
	.object({
		currentPassword: enteredPassword,
		newPassword: newPasswordField,
		confirmPassword: z.string()
	})
	.superRefine((value, ctx) => {
		if (value.newPassword === value.currentPassword) {
			ctx.addIssue({
				code: 'custom',
				path: ['newPassword'],
				message: 'Password baru harus berbeda dari password sekarang.'
			});
		}
		if (value.confirmPassword !== value.newPassword) {
			ctx.addIssue({
				code: 'custom',
				path: ['confirmPassword'],
				message: 'Tidak sama dengan password baru.'
			});
		}
	});

export const createUserSchema = z
	.object({
		name: z.string().trim().min(1, { error: 'Nama wajib diisi.' }).max(255),
		email: emailField,
		password: newPasswordField,
		...accessShape
	})
	.superRefine(companyRequiredForScopedRole);

export const accessSchema = z.object(accessShape).superRefine(companyRequiredForScopedRole);

export const clinicSchema = z.object({
	// ID perusahaan ikut di nomor dokumen dan URL (D-80), jadi tanpa spasi dan garis miring.
	companyId: companyIdField
		.min(1, { error: 'ID perusahaan wajib diisi.' })
		.regex(/^[A-Za-z0-9._-]+$/, {
			error: 'ID perusahaan hanya huruf, angka, titik, garis bawah, atau tanda hubung.'
		}),
	companyName: z.string().trim().min(1, { error: 'Nama perusahaan wajib diisi.' }).max(255),
	name: z.string().trim().min(1, { error: 'Nama IHC wajib diisi.' }).max(255)
});

export const clinicStatusSchema = z.object({
	clinicId: z.coerce.number().int().positive(),
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const userListQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch('')
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
export function readUserListQuery(params: URLSearchParams) {
	const { cari } = userListQuerySchema.parse(Object.fromEntries(params));
	const { paging } = readListQuery(params);
	return { search: cari, paging };
}

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type AccessInput = z.infer<typeof accessSchema>;
export type ClinicInput = z.infer<typeof clinicSchema>;
