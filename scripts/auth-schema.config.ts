// Hanya untuk `pnpm auth:schema`. CLI Better Auth tidak bisa memuat src/lib/server/auth.ts karena modul $app.
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { authOptions } from '../src/lib/server/auth-options.ts';

const unusedDb = drizzle(mysql.createPool('mysql://schema:schema@localhost:1/schema'));

export const auth = betterAuth({
	...authOptions,
	database: drizzleAdapter(unusedDb, { provider: 'mysql' })
});
