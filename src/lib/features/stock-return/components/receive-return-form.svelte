<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { NO_BATCH } from '#lib/features/inventory/constants.ts';
	import { formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import { receiveReturnSchema, type ReceiveReturnInput } from '../schema.ts';

	type Line = {
		id: number;
		itemName: string;
		baseUnitName: string;
		batchNumber: string;
		qtySentBase: number;
	};

	let { data, lines }: { data: SuperValidated<ReceiveReturnInput>; lines: Line[] } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			dataType: 'json',
			validators: zod4Client(receiveReturnSchema),
			confirm: {
				title: 'Konfirmasi retur diterima?',
				description: 'Stok gudang langsung bertambah.',
				label: 'Konfirmasi terima'
			}
		}
	);
	const { form: formData, enhance, submitting } = form;

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows($formData.lines, sort));

	const lineById = $derived(new Map(lines.map((line) => [line.id, line])));

	function setReceived(index: number, event: Event) {
		const qty = (event.currentTarget as HTMLInputElement).valueAsNumber;
		$formData.lines = $formData.lines.map((line, position) =>
			position === index ? { ...line, qtyReceivedBase: qty } : line
		);
	}
</script>

<form method="POST" action="?/terima" class="space-y-4" use:enhance>
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<SortHead label="No." by={SORT_BY.NUMBER} {sort} onSort={(next: Sort) => (sort = next)} />
				<Table.Head>Item</Table.Head>
				<Table.Head>Batch</Table.Head>
				<Table.Head>Dikirim</Table.Head>
				<Table.Head class="w-36">Diterima</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as { row: line, index, no } (line.lineId)}
				{@const sent = lineById.get(line.lineId)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>{sent?.itemName}</Table.Cell>
					<Table.Cell class="font-mono text-sm">
						{sent?.batchNumber === NO_BATCH ? '-' : sent?.batchNumber}
					</Table.Cell>
					<Table.Cell>
						{formatNumber(sent?.qtySentBase ?? 0)}
						{sent?.baseUnitName}
					</Table.Cell>
					<Table.Cell>
						<Input
							type="number"
							min="0"
							max={sent?.qtySentBase}
							value={line.qtyReceivedBase}
							oninput={(event: Event) => setReceived(index, event)}
							aria-label="Jumlah diterima {sent?.itemName}"
						/>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	<Button type="submit" disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Konfirmasi terima di gudang'}
	</Button>
</form>
