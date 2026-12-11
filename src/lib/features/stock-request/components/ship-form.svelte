<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import { shipmentNeedsReason } from '../reasons.ts';
	import { shipSchema, type ShipInput } from '../schema.ts';

	type Plan = {
		requestItemId: number;
		itemName: string;
		baseUnitName: string;
		qtyApprovedBase: number;
		batches: {
			batchId: number;
			batchNumber: string;
			expiresOn: string | null;
			qty: number;
			isExpired: boolean;
		}[];
		proposal: { batchId: number; qty: number }[];
		shortfall: number;
	};

	let { data, plans }: { data: SuperValidated<ShipInput>; plans: Plan[] } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			id: 'ship',
			dataType: 'json',
			validators: zod4Client(shipSchema),
			confirm: {
				title: 'Kirim barang ke klinik?',
				description: 'Stok gudang langsung berkurang.',
				label: 'Kirim'
			}
		}
	);
	const { form: formData, enhance, submitting } = form;

	// Satu urutan untuk tabel batch semua item.
	let sort = $state.raw(DEFAULT_SORT);

	const keyOf = (requestItemId: number, batchId: number) => `${requestItemId}:${batchId}`;

	const lineIndex = $derived(
		new Map($formData.lines.map((line, index) => [keyOf(line.requestItemId, line.batchId), index]))
	);
	const reasonRequired = $derived(
		shipmentNeedsReason(
			plans.map((plan) => ({
				qtyApprovedBase: plan.qtyApprovedBase,
				proposal: plan.proposal,
				allocations: $formData.lines
					.filter((line) => line.requestItemId === plan.requestItemId)
					.map((line) => ({
						batchId: line.batchId,
						qty: Number.isInteger(line.qty) ? line.qty : 0
					}))
			}))
		)
	);

	function totalFor(requestItemId: number) {
		return $formData.lines
			.filter((line) => line.requestItemId === requestItemId)
			.reduce((sum, line) => sum + (Number.isInteger(line.qty) ? line.qty : 0), 0);
	}

	function setQty(index: number, event: Event) {
		const qty = (event.currentTarget as HTMLInputElement).valueAsNumber;
		$formData.lines = $formData.lines.map((line, position) =>
			position === index ? { ...line, qty } : line
		);
	}
</script>

<form method="POST" action="?/kirim" class="space-y-6" use:enhance>
	{#each plans as plan (plan.requestItemId)}
		<div class="space-y-2">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h3 class="font-medium">{plan.itemName}</h3>
				<p class="text-sm text-muted-foreground">
					Disetujui {formatNumber(plan.qtyApprovedBase)}
					{plan.baseUnitName} · dikirim {formatNumber(totalFor(plan.requestItemId))}
				</p>
			</div>
			{#if plan.shortfall > 0}
				<p class="text-sm text-destructive">
					Stok gudang yang belum kedaluwarsa kurang {formatNumber(plan.shortfall)}
					{plan.baseUnitName}.
				</p>
			{/if}
			{#if plan.batches.length === 0}
				<p class="text-sm text-muted-foreground">Tidak ada stok di gudang.</p>
			{:else}
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								{sort}
								onSort={(next: Sort) => (sort = next)}
							/>
							<Table.Head>Batch</Table.Head>
							<SortHead
								label="Kedaluwarsa"
								by={SORT_BY.DATE}
								{sort}
								onSort={(next: Sort) => (sort = next)}
							/>
							<Table.Head>Stok gudang</Table.Head>
							<Table.Head class="w-36">Kirim</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each numberRows(plan.batches, sort, (batch) => batch.expiresOn) as { row: batch, no } (batch.batchId)}
							{@const index = lineIndex.get(keyOf(plan.requestItemId, batch.batchId))}
							<Table.Row>
								<Table.Cell>{no}</Table.Cell>
								<Table.Cell class="font-mono text-sm">{batch.batchNumber || '-'}</Table.Cell>
								<Table.Cell>
									{batch.expiresOn ? formatCalendarDate(batch.expiresOn) : '-'}
									{#if batch.isExpired}<StatusBadge tone="danger">Kedaluwarsa</StatusBadge>{/if}
								</Table.Cell>
								<Table.Cell>{formatNumber(batch.qty)} {plan.baseUnitName}</Table.Cell>
								<Table.Cell>
									{#if index !== undefined}
										<Input
											type="number"
											min="0"
											max={batch.qty}
											value={$formData.lines[index]?.qty}
											oninput={(event: Event) => setQty(index, event)}
											aria-label="Jumlah kirim batch {batch.batchNumber}"
										/>
									{/if}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/if}
		</div>
	{/each}

	<div class="space-y-2">
		<Label for="ship-reason">
			Alasan {reasonRequired
				? '(wajib karena berbeda dari usulan FEFO atau kurang dari yang disetujui)'
				: '(opsional)'}
		</Label>
		<Textarea id="ship-reason" bind:value={$formData.reason} />
	</div>

	<Button type="submit" disabled={$submitting}>
		{$submitting ? 'Mengirim...' : 'Kirim ke klinik'}
	</Button>
</form>
