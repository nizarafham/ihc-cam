<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { STOCK_RETURN_STATUS_LABEL, type StockReturnStatus } from '../constants.ts';

	let { status }: { status: string } = $props();

	const TONE: Record<StockReturnStatus, Tone> = { SENT: 'warning', RECEIVED: 'success' };
	const value = $derived(status as StockReturnStatus);
</script>

<StatusBadge tone={TONE[value]}>{STOCK_RETURN_STATUS_LABEL[value]}</StatusBadge>
