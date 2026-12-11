<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import {
		STOCK_REQUEST_STATUS,
		STOCK_REQUEST_STATUS_LABEL,
		type StockRequestStatus
	} from '../constants.ts';

	let { status }: { status: string } = $props();

	const value = $derived(status as StockRequestStatus);
	const variant = $derived.by(() => {
		if (value === STOCK_REQUEST_STATUS.REJECTED) return 'destructive';
		if (value === STOCK_REQUEST_STATUS.RECEIVED) return 'outline';
		return 'secondary';
	});
</script>

<Badge {variant}>{STOCK_REQUEST_STATUS_LABEL[value]}</Badge>
