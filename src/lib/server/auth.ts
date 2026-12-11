import { BETTER_AUTH_SECRET, BETTER_AUTH_URL } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { eq } from 'drizzle-orm';
import { authOptions } from './auth-options.ts';
import { db } from './db/index.ts';
import * as authSchema from './db/schema/auth.ts';

export const auth = betterAuth({
	...authOptions,
	baseURL: BETTER_AUTH_URL,
	secret: BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'mysql', schema: authSchema }),
	databaseHooks: {
		session: {
			create: {
				// User nonaktif tidak boleh mendapat sesi baru (login ditolak).
				before: async (session) => {
					const [row] = await db
						.select({ isActive: authSchema.user.isActive })
						.from(authSchema.user)
						.where(eq(authSchema.user.id, session.userId));
					if (!row?.isActive) return false;
				}
			}
		}
	},
	plugins: [
		// Harus plugin terakhir.
		sveltekitCookies(getRequestEvent)
	]
});
