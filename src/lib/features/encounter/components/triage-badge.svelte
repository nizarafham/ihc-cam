<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { TRIAGE_LABEL, type Triage } from '../constants.ts';

	let { triage }: { triage: string | null } = $props();

	const TONE: Record<Triage, Tone> = { RED: 'danger', YELLOW: 'warning', GREEN: 'success' };
	const value = $derived(triage as Triage | null);
</script>

{#if value}
	<StatusBadge tone={TONE[value]}>{TRIAGE_LABEL[value]}</StatusBadge>
{:else}
	<span class="text-sm text-muted-foreground">Belum diasesmen</span>
{/if}
