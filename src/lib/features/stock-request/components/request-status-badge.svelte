<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { STOCK_REQUEST_STATUS_LABEL, type StockRequestStatus } from '../constants.ts';

	let { status }: { status: string } = $props();

	const TONE: Record<StockRequestStatus, Tone> = {
		SUBMITTED: 'warning',
		APPROVED: 'info',
		REJECTED: 'danger',
		SHIPPED: 'info',
		RECEIVED: 'success'
	};
	const value = $derived(status as StockRequestStatus);
</script>

<StatusBadge tone={TONE[value]}>{STOCK_REQUEST_STATUS_LABEL[value]}</StatusBadge>
