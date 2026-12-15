import { WAITING_WORK, type NotificationSummary, type WaitingWork } from './constants.ts';

// Angka di satu menu sidebar.
export function waitingOnRoute(waiting: readonly WaitingWork[], route: string): number {
	return waiting
		.filter((work) => WAITING_WORK[work.kind].route === route)
		.reduce((sum, work) => sum + work.total, 0);
}

// Angka lonceng: semua angka menu ditambah notifikasi yang belum dibaca.
export function bellTotal({ unread, waiting }: NotificationSummary): number {
	return waiting.reduce((sum, work) => sum + work.total, unread);
}

export function badgeText(total: number): string {
	return total > 99 ? '99+' : String(total);
}
