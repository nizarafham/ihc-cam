<script lang="ts">
	import { resolve } from '$app/paths';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { NO_BATCH } from '#lib/features/inventory/constants.ts';
	import ReceiveForm from '#lib/features/stock-request/components/receive-form.svelte';
	import RequestStatusBadge from '#lib/features/stock-request/components/request-status-badge.svelte';
	import ReviewForm from '#lib/features/stock-request/components/review-form.svelte';
	import ShipForm from '#lib/features/stock-request/components/ship-form.svelte';
	import { formatCalendarDate, formatDateTime, formatNumber, formatRupiah } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const request = $derived(data.request);
	const sumOf = (values: (number | null)[]) =>
		values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

	const rows = $derived(
		data.items.map((item) => {
			const shipped = sumOf(item.shipments.map((shipment) => shipment.qtyShippedBase));
			const received = sumOf(item.shipments.map((shipment) => shipment.qtyReceivedBase));
			return { ...item, shipped, received, shortfall: request.receivedAt ? shipped - received : 0 };
		})
	);
	const shipmentRows = $derived(
		data.items.flatMap((item) =>
			item.shipments.map((shipment) => ({
				...shipment,
				itemName: item.itemName,
				baseUnitName: item.baseUnitName
			}))
		)
	);
	let itemSort = $state.raw(DEFAULT_SORT);
	let batchSort = $state.raw(DEFAULT_SORT);
	const itemTable = $derived(numberRows(rows, itemSort));
	const batchTable = $derived(numberRows(shipmentRows, batchSort, (row) => row.expiresOn));
	// Kiriman sebelum harga per perusahaan (D-72) tidak punya harga.
	const isPriced = $derived(shipmentRows.some((row) => row.valueCents !== null));
	const totalValueCents = $derived(sumOf(shipmentRows.map((row) => row.valueCents)));

	const timeline = $derived(
		[
			{ label: 'Diajukan', at: request.requestedAt, by: request.requesterName, note: request.note },
			{
				label: 'Ditinjau',
				at: request.reviewedAt,
				by: request.reviewerName,
				note: request.reviewReason
			},
			{
				label: 'Dikirim',
				at: request.shippedAt,
				by: request.shipperName,
				note: request.shipReason
			},
			{ label: 'Diterima', at: request.receivedAt, by: request.receiverName, note: null }
		].filter((step) => step.at !== null)
	);
</script>

<svelte:head>
	<title>Permintaan {request.number} · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Permintaan {request.number}"
		subtitle={request.clinicName}
		back={{ href: resolve('/(app)/stok/permintaan'), label: 'Permintaan Stok' }}
	>
		{#snippet badges()}
			<RequestStatusBadge status={request.status} />
		{/snippet}
		{#if data.permissions.hasDeliveryNote}
			<Button
				href={resolve('/(app)/stok/permintaan/[nomor]/surat-jalan', { nomor: request.number })}
				variant="secondary"
			>
				<PrinterIcon />
				PDF Surat Jalan
			</Button>
		{/if}
	</PageHeader>

	<Card.Root>
		<Card.Content>
			<ol class="grid gap-4 text-sm sm:grid-cols-4">
				{#each timeline as step (step.label)}
					<li>
						<p class="font-medium">{step.label}</p>
						<p class="text-muted-foreground">
							{step.by ?? '-'}{step.at ? `, ${formatDateTime(step.at)}` : ''}
						</p>
						{#if step.note}<p class="mt-1">{step.note}</p>{/if}
					</li>
				{/each}
			</ol>
		</Card.Content>
	</Card.Root>

	<Table.Root>
		<Table.Header>
			<Table.Row>
				<SortHead
					label="No."
					by={SORT_BY.NUMBER}
					sort={itemSort}
					onSort={(next: Sort) => (itemSort = next)}
				/>
				<Table.Head>Item</Table.Head>
				<Table.Head>Diminta</Table.Head>
				<Table.Head>Disetujui</Table.Head>
				<Table.Head>Dikirim</Table.Head>
				<Table.Head>Diterima</Table.Head>
				<Table.Head>Kurang terima</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each itemTable as { row, no } (row.id)}
				<Table.Row>
					<Table.Cell>{no}</Table.Cell>
					<Table.Cell>
						<p>{row.itemName}</p>
						<p class="font-mono text-xs text-muted-foreground">{row.itemCode}</p>
					</Table.Cell>
					<Table.Cell>
						<p>{formatNumber(row.qtyRequested)} {row.unitName}</p>
						{#if row.unitFactor !== 1}
							<p class="text-xs text-muted-foreground">
								= {formatNumber(row.qtyRequestedBase)}
								{row.baseUnitName}
							</p>
						{/if}
					</Table.Cell>
					<Table.Cell>
						{row.qtyApprovedBase === null
							? '-'
							: `${formatNumber(row.qtyApprovedBase)} ${row.baseUnitName}`}
					</Table.Cell>
					<Table.Cell>
						{row.shipments.length > 0 ? `${formatNumber(row.shipped)} ${row.baseUnitName}` : '-'}
					</Table.Cell>
					<Table.Cell>
						{request.receivedAt ? `${formatNumber(row.received)} ${row.baseUnitName}` : '-'}
					</Table.Cell>
					<Table.Cell class={row.shortfall > 0 ? 'font-medium text-destructive' : ''}>
						{request.receivedAt ? `${formatNumber(row.shortfall)} ${row.baseUnitName}` : '-'}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	{#if shipmentRows.length > 0 && !data.receiveForm}
		<Card.Root>
			<Card.Header>
				<Card.Title>Rincian batch dikirim</Card.Title>
			</Card.Header>
			<Card.Content>
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								sort={batchSort}
								onSort={(next: Sort) => (batchSort = next)}
							/>
							<Table.Head>Item</Table.Head>
							<Table.Head>Batch</Table.Head>
							<SortHead
								label="Kedaluwarsa"
								by={SORT_BY.DATE}
								sort={batchSort}
								onSort={(next: Sort) => (batchSort = next)}
							/>
							<Table.Head>Dikirim</Table.Head>
							<Table.Head>Diterima</Table.Head>
							{#if isPriced}
								<Table.Head>Harga</Table.Head>
								<Table.Head>Nilai</Table.Head>
							{/if}
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each batchTable as { row: shipment, no } (shipment.id)}
							<Table.Row>
								<Table.Cell>{no}</Table.Cell>
								<Table.Cell>{shipment.itemName}</Table.Cell>
								<Table.Cell class="font-mono text-sm">
									{shipment.batchNumber === NO_BATCH ? '-' : shipment.batchNumber}
								</Table.Cell>
								<Table.Cell>
									{shipment.expiresOn ? formatCalendarDate(shipment.expiresOn) : '-'}
								</Table.Cell>
								<Table.Cell>
									{formatNumber(shipment.qtyShippedBase)}
									{shipment.baseUnitName}
								</Table.Cell>
								<Table.Cell>
									{shipment.qtyReceivedBase === null
										? '-'
										: `${formatNumber(shipment.qtyReceivedBase)} ${shipment.baseUnitName}`}
								</Table.Cell>
								{#if isPriced}
									<Table.Cell>
										{shipment.unitPriceCents === null
											? '-'
											: `${formatRupiah(shipment.unitPriceCents)} / ${shipment.baseUnitName}`}
									</Table.Cell>
									<Table.Cell>
										{shipment.valueCents === null ? '-' : formatRupiah(shipment.valueCents)}
									</Table.Cell>
								{/if}
							</Table.Row>
						{/each}
					</Table.Body>
					{#if isPriced}
						<Table.Footer>
							<Table.Row>
								<Table.Cell colspan={7} class="font-medium">Total nilai kiriman</Table.Cell>
								<Table.Cell class="font-medium">{formatRupiah(totalValueCents)}</Table.Cell>
							</Table.Row>
						</Table.Footer>
					{/if}
				</Table.Root>
			</Card.Content>
		</Card.Root>
	{/if}

	{#if data.reviewForm}
		<Card.Root>
			<Card.Header>
				<Card.Title>Tinjau permintaan</Card.Title>
			</Card.Header>
			<Card.Content>
				<ReviewForm data={data.reviewForm} items={data.items} />
			</Card.Content>
		</Card.Root>
	{/if}

	{#if data.shipForm}
		<Card.Root>
			<Card.Header>
				<Card.Title>Kirim dari gudang</Card.Title>
			</Card.Header>
			<Card.Content>
				<ShipForm data={data.shipForm} plans={data.plans} />
			</Card.Content>
		</Card.Root>
	{/if}

	{#if data.receiveForm}
		<Card.Root>
			<Card.Header>
				<Card.Title>Konfirmasi terima</Card.Title>
			</Card.Header>
			<Card.Content>
				<ReceiveForm data={data.receiveForm} shipments={shipmentRows} />
			</Card.Content>
		</Card.Root>
	{/if}
</div>
