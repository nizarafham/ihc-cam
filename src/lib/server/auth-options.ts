import type { BetterAuthOptions } from 'better-auth';

// Dipakai bersama oleh auth.ts dan scripts/auth-schema.config.ts supaya schema hasil generate selalu cocok.
export const authOptions = {
	emailAndPassword: { enabled: true, disableSignUp: true },
	user: {
		additionalFields: {
			isActive: { type: 'boolean', required: true, defaultValue: true, input: false }
		}
	}
} satisfies Partial<BetterAuthOptions>;
