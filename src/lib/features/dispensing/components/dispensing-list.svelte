<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import ReasonDialog from '#lib/components/shared/reason-dialog.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { formatDateTime, formatNumber } from '#lib/format.ts';

	type Dispensing = {
		id: number;
		itemName: string;
		itemCode: string;
		qty: number;
		unitName: string;
		instructions: string | null;
		givenAt: Date;
		giverName: string;
		cancelledAt: Date | null;
		cancellerName: string | null;
		cancelReason: string | null;
	};

	type Props = { dispensings: Dispensing[]; canCancel: boolean };

	let { dispensings, canCancel }: Props = $props();
</script>

<ul class="divide-y text-sm">
	{#each dispensings as row (row.id)}
		<li class="flex flex-wrap items-start justify-between gap-2 py-2">
			<div class="space-y-1">
				<p class="font-medium" class:line-through={row.cancelledAt}>
					{row.itemName}, {formatNumber(row.qty)}
					{row.unitName}
				</p>
				{#if row.instructions}<p>{row.instructions}</p>{/if}
				<p class="text-xs text-muted-foreground">
					Diberikan {row.giverName}, {formatDateTime(row.givenAt)}
				</p>
				{#if row.cancelledAt}
					<p class="text-xs text-muted-foreground">
						<StatusBadge tone="danger">Dibatalkan</StatusBadge>
						{row.cancellerName}, {formatDateTime(row.cancelledAt)}: {row.cancelReason}
					</p>
				{/if}
			</div>
			{#if canCancel && !row.cancelledAt}
				<ReasonDialog
					label="Batalkan"
					icon={BanIcon}
					title="Batalkan pemberian {row.itemName}"
					description="Stok kembali ke klinik. Catatan ini tetap tersimpan sebagai dibatalkan."
					action="?/batalObat"
					fields={{ dispensingId: row.id }}
					size="sm"
				/>
			{/if}
		</li>
	{:else}
		<li class="py-2 text-muted-foreground">Belum ada obat atau BHP yang diberikan.</li>
	{/each}
</ul>
