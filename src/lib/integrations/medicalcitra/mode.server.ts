import { createRingkasanClient, type RingkasanClient } from './client.server.ts';
import { MOCK_API_KEY, MOCK_BASE_URL, mockFetch } from './mock.server.ts';

export type MedicalcitraEnv = {
	mode: 'mock' | 'live';
	apiUrl: string | undefined;
	apiKey: string | undefined;
};

// Dipisah dari index.server.ts supaya pemilihan mode bisa diuji tanpa $app/env.
export function createClientForMode(env: MedicalcitraEnv): RingkasanClient {
	if (env.mode === 'mock') {
		return createRingkasanClient({
			fetch: mockFetch,
			baseUrl: MOCK_BASE_URL,
			apiKey: MOCK_API_KEY
		});
	}
	if (!env.apiUrl || !env.apiKey) {
		throw new Error(
			'MEDICALCITRA_API_URL dan MEDICALCITRA_API_KEY wajib diisi saat MEDICALCITRA_MODE=live'
		);
	}
	return createRingkasanClient({ fetch, baseUrl: env.apiUrl, apiKey: env.apiKey });
}
