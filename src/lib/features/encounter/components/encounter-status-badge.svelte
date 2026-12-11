<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { ENCOUNTER_STATUS_LABEL, type EncounterStatus } from '../constants.ts';

	let { status }: { status: string } = $props();

	const TONE: Record<EncounterStatus, Tone> = {
		IN_NURSING: 'info',
		WAITING_DOCTOR: 'warning',
		WITH_DOCTOR: 'info',
		OBSERVATION: 'warning',
		FINISHED: 'success',
		CANCELLED: 'danger'
	};
	const value = $derived(status as EncounterStatus);
</script>

<StatusBadge tone={TONE[value]}>{ENCOUNTER_STATUS_LABEL[value]}</StatusBadge>
