<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { NO_BATCH, WAREHOUSE_NAME } from '#lib/features/inventory/constants.ts';
	import { formatCalendarDate, formatDateTime, formatNumber, formatRupiah } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows(data.lines, sort, (line) => line.expiresOn));
</script>

<svelte:head>
	<title>Faktur {data.receipt.invoiceNumber} · Penerimaan · IHC</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader
		title="Faktur {data.receipt.invoiceNumber}"
		subtitle={data.receipt.supplierName}
		back={{ href: resolve('/(app)/stok/penerimaan'), label: 'Penerimaan Barang' }}
	/>

	<Card.Root>
		<Card.Content>
			<dl class="grid gap-4 text-sm sm:grid-cols-3">
				<div>
					<dt class="text-muted-foreground">Tanggal terima</dt>
					<dd>{formatCalendarDate(data.receipt.receivedOn)}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Dicatat oleh</dt>
					<dd>{data.receipt.createdByName}, {formatDateTime(data.receipt.createdAt)}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Lokasi</dt>
					<dd>{WAREHOUSE_NAME}</dd>
				</div>
				{#if data.receipt.note}
					<div class="sm:col-span-3">
						<dt class="text-muted-foreground">Catatan</dt>
						<dd>{data.receipt.note}</dd>
					</div>
				{/if}
			</dl>
		</Card.Content>
	</Card.Root>

	<Table.Root>
		<Table.Header>
			<Table.Row>
				<SortHead label="No." by={SORT_BY.NUMBER} {sort} onSort={(next: Sort) => (sort = next)} />
				<Table.Head>Item</Table.Head>
				<Table.Head>Batch</Table.Head>
				<SortHead
					label="Kedaluwarsa"
					by={SORT_BY.DATE}
					{sort}
					onSort={(next: Sort) => (sort = next)}
				/>
				<Table.Head>Jumlah</Table.Head>
				<Table.Head>Harga beli</Table.Head>
				<Table.Head>Subtotal</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as { row: line, no } (line.id)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>
						<p>{line.itemName}</p>
						<p class="font-mono text-xs text-muted-foreground">{line.itemCode}</p>
					</Table.Cell>
					<Table.Cell class="font-mono text-sm">
						{line.batchNumber === NO_BATCH ? '-' : line.batchNumber}
					</Table.Cell>
					<Table.Cell>{line.expiresOn ? formatCalendarDate(line.expiresOn) : '-'}</Table.Cell>
					<Table.Cell>
						<p>{formatNumber(line.qty)} {line.unitName}</p>
						{#if line.unitFactor !== 1}
							<p class="text-xs text-muted-foreground">
								= {formatNumber(line.qtyBase)}
								{line.baseUnitName}
							</p>
						{/if}
					</Table.Cell>
					<Table.Cell>
						{formatRupiah(line.unitPriceCents)} / {line.unitName}
					</Table.Cell>
					<Table.Cell>{formatRupiah(line.lineTotalCents)}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
		<Table.Footer>
			<Table.Row>
				<Table.Cell colspan={6} class="font-medium">Total</Table.Cell>
				<Table.Cell class="font-medium">{formatRupiah(data.totalCents)}</Table.Cell>
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>
