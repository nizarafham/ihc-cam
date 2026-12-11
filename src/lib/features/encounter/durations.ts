import { ENCOUNTER_STATUS } from './constants.ts';

export type StatusEvent = { toStatus: string; createdAt: Date };

export type VisitDurations = {
	totalMs: number;
	firstConsultationMs: number | null;
	observationMs: number | null;
};

// Memisahkan konsultasi awal, observasi, dan total kunjungan (FR-IHC-032).
// events berurutan; now dipakai sebagai batas akhir selama kunjungan masih berjalan.
export function visitDurations(
	visit: { startedAt: Date; endedAt: Date | null },
	events: readonly StatusEvent[],
	now: Date
): VisitDurations {
	const end = visit.endedAt ?? now;
	const spans = mergeSameStatus(events).map((event, index, all) => ({
		status: event.toStatus,
		ms: (all[index + 1]?.createdAt ?? end).getTime() - event.createdAt.getTime()
	}));
	const consultation = spans.find((span) => span.status === ENCOUNTER_STATUS.WITH_DOCTOR);
	const observations = spans.filter((span) => span.status === ENCOUNTER_STATUS.OBSERVATION);

	return {
		totalMs: end.getTime() - visit.startedAt.getTime(),
		firstConsultationMs: consultation?.ms ?? null,
		observationMs:
			observations.length > 0 ? observations.reduce((sum, span) => sum + span.ms, 0) : null
	};
}

// Ambil alih dokter mencatat status yang sama dua kali; itu tetap satu konsultasi.
function mergeSameStatus(events: readonly StatusEvent[]): StatusEvent[] {
	return events.filter((event, index) => event.toStatus !== events[index - 1]?.toStatus);
}
