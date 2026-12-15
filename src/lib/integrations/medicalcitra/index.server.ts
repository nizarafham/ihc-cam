import { MEDICALCITRA_API_KEY, MEDICALCITRA_API_URL, MEDICALCITRA_MODE } from '$app/env/private';
import { createClientForMode } from './mode.server.ts';

// Satu-satunya pintu ke medicalcitra (FR-IHC-052). Konfigurasi salah langsung gagal saat modul dimuat.
export const ringkasanClient = createClientForMode({
	mode: MEDICALCITRA_MODE,
	apiUrl: MEDICALCITRA_API_URL,
	apiKey: MEDICALCITRA_API_KEY
});

export type {
	ActingContext,
	EmployeeSummary,
	McuHistory,
	McuSummary,
	Page,
	WithRequestId
} from './types.ts';
