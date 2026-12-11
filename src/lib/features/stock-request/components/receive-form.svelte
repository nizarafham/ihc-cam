<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import { receiveSchema, type ReceiveInput } from '../schema.ts';

	type Shipment = {
		id: number;
		itemName: string;
		baseUnitName: string;
		batchNumber: string;
		expiresOn: string | null;
		qtyShippedBase: number;
	};

	let { data, shipments }: { data: SuperValidated<ReceiveInput>; shipments: Shipment[] } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			id: 'receive',
			dataType: 'json',
			validators: zod4Client(receiveSchema),
			confirm: {
				title: 'Konfirmasi barang diterima?',
				description: 'Stok klinik langsung bertambah.',
				label: 'Konfirmasi terima'
			}
		}
	);
	const { form: formData, enhance, submitting } = form;

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows($formData.lines, sort));

	const shipmentById = $derived(new Map(shipments.map((shipment) => [shipment.id, shipment])));
	const shortfall = $derived(
		$formData.lines.reduce((sum, line) => {
			const shipped = shipmentById.get(line.shipmentId)?.qtyShippedBase ?? 0;
			return sum + shipped - (Number.isInteger(line.qtyReceivedBase) ? line.qtyReceivedBase : 0);
		}, 0)
	);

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
			{#each rows as { row: line, index, no } (line.shipmentId)}
				{@const shipment = shipmentById.get(line.shipmentId)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>{shipment?.itemName}</Table.Cell>
					<Table.Cell>
						<span class="font-mono text-sm">{shipment?.batchNumber || '-'}</span>
						{#if shipment?.expiresOn}
							<span class="text-sm text-muted-foreground">
								ED {formatCalendarDate(shipment.expiresOn)}
							</span>
						{/if}
					</Table.Cell>
					<Table.Cell>
						{formatNumber(shipment?.qtyShippedBase ?? 0)}
						{shipment?.baseUnitName}
					</Table.Cell>
					<Table.Cell>
						<Input
							type="number"
							min="0"
							max={shipment?.qtyShippedBase}
							value={line.qtyReceivedBase}
							oninput={(event: Event) => setReceived(index, event)}
							aria-label="Jumlah diterima {shipment?.itemName} batch {shipment?.batchNumber}"
						/>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	{#if shortfall > 0}
		<p class="text-sm text-destructive">
			Kurang terima {formatNumber(shortfall)} unit akan tercatat di permintaan ini.
		</p>
	{/if}

	<Button type="submit" disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Konfirmasi terima'}
	</Button>
</form>
