<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { OUTCOME_LABEL, type Outcome } from '../constants.ts';

	let { outcome }: { outcome: string } = $props();

	const TONE: Record<Outcome, Tone> = {
		DISCHARGED: 'success',
		REFERRED: 'warning',
		CONTROL: 'info'
	};
	const value = $derived(outcome as Outcome);
</script>

<StatusBadge tone={TONE[value]}>{OUTCOME_LABEL[value]}</StatusBadge>
