<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import ReasonDialog from '#lib/components/shared/reason-dialog.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { formatDateTime, formatNumber } from '#lib/format.ts';

	type EncounterProcedure = {
		id: number;
		procedureName: string;
		qty: number;
		note: string | null;
		performedAt: Date;
		performerName: string;
		cancelledAt: Date | null;
		cancellerName: string | null;
		cancelReason: string | null;
	};

	type Props = { procedures: EncounterProcedure[]; canCancel: boolean };

	let { procedures, canCancel }: Props = $props();
</script>

<ul class="divide-y text-sm">
	{#each procedures as row (row.id)}
		<li class="flex flex-wrap items-start justify-between gap-2 py-2">
			<div class="space-y-1">
				<p class="font-medium" class:line-through={row.cancelledAt}>
					{row.procedureName}, {formatNumber(row.qty)} kali
				</p>
				{#if row.note}<p>{row.note}</p>{/if}
				<p class="text-xs text-muted-foreground">
					Dilakukan {row.performerName}, {formatDateTime(row.performedAt)}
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
					title="Batalkan tindakan {row.procedureName}"
					description="Catatan ini tetap tersimpan sebagai dibatalkan."
					action="?/batalTindakan"
					fields={{ encounterProcedureId: row.id }}
					size="sm"
				/>
			{/if}
		</li>
	{:else}
		<li class="py-2 text-muted-foreground">Belum ada tindakan.</li>
	{/each}
</ul>
