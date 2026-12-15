import { resolve } from '$app/paths';
import { REFRESH_INTERVAL_MS, type NotificationSummary } from './constants.ts';

// null berarti angka lama dibiarkan: jaringan putus atau sesi habis (dijawab redirect ke login).
// Sengaja bukan invalidate(): kegagalannya akan mengganti halaman yang sedang diisi dengan halaman error.
export async function fetchSummary(): Promise<NotificationSummary | null> {
	try {
		const response = await fetch(resolve('/(app)/notifikasi/jumlah'));
		if (!response.ok || response.redirected) return null;
		return (await response.json()) as NotificationSummary;
	} catch {
		return null;
	}
}

// Hanya selama tab terlihat. Mengembalikan fungsi untuk berhenti.
export function refreshRegularly(refresh: () => Promise<void>): () => void {
	const refreshIfVisible = () => {
		if (document.visibilityState === 'visible') void refresh();
	};
	const timer = setInterval(refreshIfVisible, REFRESH_INTERVAL_MS);
	document.addEventListener('visibilitychange', refreshIfVisible);
	return () => {
		clearInterval(timer);
		document.removeEventListener('visibilitychange', refreshIfVisible);
	};
}
