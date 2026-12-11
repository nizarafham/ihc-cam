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
	import { NO_BATCH } from '#lib/features/inventory/constants.ts';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import { stockReturnSchema, type StockReturnInput } from '../schema.ts';

	type Batch = {
		itemId: number;
		itemCode: string;
		itemName: string;
		baseUnitName: string;
		batchId: number;
		batchNumber: string;
		expiresOn: string | null;
		qty: number;
		isExpired: boolean;
	};

	let { data, batches }: { data: SuperValidated<StockReturnInput>; batches: Batch[] } = $props();

	// Baris per batch dikirim sebagai JSON, jadi form ini butuh JavaScript.
	const form = actionForm(
		untrack(() => data),
		{
			dataType: 'json',
			validators: zod4Client(stockReturnSchema),
			confirm: {
				title: 'Kirim retur ini?',
				description: 'Stok klinik langsung berkurang.',
				label: 'Kirim retur'
			},
			redirectText: 'Retur dikirim.'
		}
	);
	const { form: formData, errors, enhance, submitting } = form;

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows($formData.lines, sort));

	const batchByKey = $derived(
		new Map(batches.map((batch) => [`${batch.itemId}:${batch.batchId}`, batch]))
	);

	function setQty(index: number, event: Event) {
		const qty = (event.currentTarget as HTMLInputElement).valueAsNumber;
		$formData.lines = $formData.lines.map((line, position) =>
			position === index ? { ...line, qty } : line
		);
	}
</script>

<form method="POST" class="space-y-4" use:enhance>
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<SortHead label="No." by={SORT_BY.NUMBER} {sort} onSort={(next: Sort) => (sort = next)} />
				<Table.Head>Item</Table.Head>
				<Table.Head>Batch</Table.Head>
				<Table.Head>Saldo</Table.Head>
				<Table.Head class="w-36">Jumlah retur</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as { row: line, index, no } (`${line.itemId}:${line.batchId}`)}
				{@const batch = batchByKey.get(`${line.itemId}:${line.batchId}`)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>
						<p>{batch?.itemName}</p>
						<p class="font-mono text-xs text-muted-foreground">{batch?.itemCode}</p>
					</Table.Cell>
					<Table.Cell>
						{#if batch?.batchNumber === NO_BATCH}
							<span class="text-muted-foreground">Tanpa batch</span>
						{:else}
							<span class="font-mono text-sm">{batch?.batchNumber}</span>
							<span class="text-sm text-muted-foreground">
								ED {batch?.expiresOn ? formatCalendarDate(batch.expiresOn) : '-'}
							</span>
						{/if}
						{#if batch?.isExpired}<StatusBadge tone="danger">Kedaluwarsa</StatusBadge>{/if}
					</Table.Cell>
					<Table.Cell>
						{formatNumber(batch?.qty ?? 0)}
						{batch?.baseUnitName}
					</Table.Cell>
					<Table.Cell>
						<Input
							type="number"
							min="0"
							max={batch?.qty}
							value={line.qty}
							oninput={(event: Event) => setQty(index, event)}
							aria-label="Jumlah retur {batch?.itemName} {batch?.batchNumber}"
						/>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	<div class="space-y-2">
		<Label for="return-reason">Alasan retur</Label>
		<Textarea
			id="return-reason"
			bind:value={$formData.reason}
			placeholder="Contoh: kelebihan stok, mendekati kedaluwarsa"
		/>
		{#if $errors.reason}<p class="text-sm text-destructive">{$errors.reason[0]}</p>{/if}
	</div>

	<Button type="submit" disabled={$submitting}>
		{$submitting ? 'Mengirim...' : 'Kirim retur'}
	</Button>
</form>
