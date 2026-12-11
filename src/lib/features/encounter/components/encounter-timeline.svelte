<script lang="ts">
	import { formatDateTime, formatDuration } from '#lib/format.ts';
	import { ENCOUNTER_STATUS, ENCOUNTER_STATUS_LABEL, type EncounterStatus } from '../constants.ts';
	import type { VisitDurations } from '../durations.ts';

	type Props = {
		events: {
			id: number;
			fromStatus: string | null;
			toStatus: string;
			actorName: string;
			note: string | null;
			createdAt: Date;
		}[];
		durations: VisitDurations;
	};

	let { events, durations }: Props = $props();

	const spans = $derived(
		[
			{ label: 'Total di IHC', ms: durations.totalMs },
			{ label: 'Konsultasi awal', ms: durations.firstConsultationMs },
			{ label: 'Observasi', ms: durations.observationMs }
		].flatMap(({ label, ms }) => (ms === null ? [] : [{ label, text: formatDuration(ms) }]))
	);

	function eventLabel(event: Props['events'][number]) {
		if (event.fromStatus === null) return 'Kunjungan dimulai';
		if (event.fromStatus === event.toStatus && event.toStatus === ENCOUNTER_STATUS.WITH_DOCTOR) {
			return 'Diambil alih dokter lain';
		}
		return ENCOUNTER_STATUS_LABEL[event.toStatus as EncounterStatus];
	}
</script>

<div class="space-y-4 text-sm">
	<dl class="space-y-1">
		{#each spans as span (span.label)}
			<div class="flex justify-between gap-4">
				<dt class="text-muted-foreground">{span.label}</dt>
				<dd class="font-medium">{span.text}</dd>
			</div>
		{/each}
	</dl>
	<ol class="space-y-3 border-l pl-4">
		{#each events as event (event.id)}
			<li>
				<p class="font-medium">{eventLabel(event)}</p>
				<p class="text-xs text-muted-foreground">
					{event.actorName}, {formatDateTime(event.createdAt)}
				</p>
				{#if event.note}<p class="whitespace-pre-line">{event.note}</p>{/if}
			</li>
		{/each}
	</ol>
</div>
