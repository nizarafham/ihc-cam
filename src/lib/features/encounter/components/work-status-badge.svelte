<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { WORK_STATUS_LABEL, type WorkStatus } from '../fitness.ts';

	// null: MCU sudah ada tetapi dokter MCU belum mengisi kategorinya (D-82).
	let { status }: { status: string | null } = $props();

	const TONE: Record<WorkStatus, Tone> = {
		FIT: 'success',
		FIT_WITH_RECOMMENDATION: 'warning',
		TEMPORARY_UNFIT: 'danger'
	};
	const value = $derived(status as WorkStatus | null);
</script>

{#if value}
	<StatusBadge tone={TONE[value]}>{WORK_STATUS_LABEL[value]}</StatusBadge>
{:else}
	<StatusBadge tone="neutral">Kategori belum diisi</StatusBadge>
{/if}
