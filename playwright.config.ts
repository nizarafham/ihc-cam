import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

if (existsSync('.env')) process.loadEnvFile('.env');

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;

// E2E memakai DB dari DATABASE_URL yang sudah di-migrate dan di-seed (`pnpm db:seed`).
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	use: { baseURL: BASE_URL },
	webServer: {
		command: 'pnpm build && pnpm preview',
		port: PORT,
		// Build saja butuh sekitar 45 detik; batas bawaan 60 detik terlewati saat komputer sibuk.
		timeout: 180_000,
		reuseExistingServer: !process.env.CI,
		env: { BETTER_AUTH_URL: BASE_URL }
	}
});
