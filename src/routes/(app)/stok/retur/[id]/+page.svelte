<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { NO_BATCH, WAREHOUSE_NAME } from '#lib/features/inventory/constants.ts';
	import ReceiveReturnForm from '#lib/features/stock-return/components/receive-return-form.svelte';
	import {
		STOCK_RETURN_STATUS,
		STOCK_RETURN_STATUS_LABEL,
		type StockReturnStatus
	} from '#lib/features/stock-return/constants.ts';
	import { formatCalendarDate, formatDateTime, formatNumber } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let sort = $state.raw(DEFAULT_SORT);
	const rows = $derived(numberRows(data.lines, sort, (line) => line.expiresOn));

	const stockReturn = $derived(data.stockReturn);
	const isReceived = $derived(stockReturn.status === STOCK_RETURN_STATUS.RECEIVED);
</script>

<svelte:head>
	<title>Retur #{stockReturn.id} · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Retur #{stockReturn.id}"
		subtitle="{stockReturn.clinicName} → {WAREHOUSE_NAME}"
		back={{ href: resolve('/(app)/stok/retur'), label: 'Retur Stok' }}
	>
		{#snippet badges()}
			<Badge variant={isReceived ? 'outline' : 'secondary'}>
				{STOCK_RETURN_STATUS_LABEL[stockReturn.status as StockReturnStatus]}
			</Badge>
		{/snippet}
	</PageHeader>

	<Card.Root>
		<Card.Content>
			<dl class="grid gap-4 text-sm sm:grid-cols-3">
				<div>
					<dt class="text-muted-foreground">Dikirim</dt>
					<dd>{stockReturn.senderName}, {formatDateTime(stockReturn.sentAt)}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Diterima</dt>
					<dd>
						{stockReturn.receivedAt
							? `${stockReturn.receiverName ?? '-'}, ${formatDateTime(stockReturn.receivedAt)}`
							: '-'}
					</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Alasan</dt>
					<dd>{stockReturn.reason}</dd>
				</div>
			</dl>
		</Card.Content>
	</Card.Root>

	{#if data.receiveForm}
		<Card.Root>
			<Card.Header>
				<Card.Title>Konfirmasi terima di gudang</Card.Title>
			</Card.Header>
			<Card.Content>
				<ReceiveReturnForm data={data.receiveForm} lines={data.lines} />
			</Card.Content>
		</Card.Root>
	{:else}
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
					<Table.Head>Dikirim</Table.Head>
					<Table.Head>Diterima</Table.Head>
					<Table.Head>Kurang terima</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as { row: line, no } (line.id)}
					{@const shortfall = isReceived ? line.qtySentBase - (line.qtyReceivedBase ?? 0) : 0}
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
							{formatNumber(line.qtySentBase)}
							{line.baseUnitName}
						</Table.Cell>
						<Table.Cell>
							{line.qtyReceivedBase === null
								? '-'
								: `${formatNumber(line.qtyReceivedBase)} ${line.baseUnitName}`}
						</Table.Cell>
						<Table.Cell class={shortfall > 0 ? 'font-medium text-destructive' : ''}>
							{isReceived ? `${formatNumber(shortfall)} ${line.baseUnitName}` : '-'}
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	{/if}
</div>
