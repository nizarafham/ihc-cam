<script lang="ts">
	import { resolve } from '$app/paths';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import BackButton from '#lib/components/shared/back-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { NO_BATCH, WAREHOUSE_NAME } from '#lib/features/inventory/constants.ts';
	import { formatCalendarDate, formatDateTime, formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const request = $derived(data.request);
	const lines = $derived(
		data.items.flatMap((item) =>
			item.shipments.map((shipment) => ({
				...shipment,
				itemCode: item.itemCode,
				itemName: item.itemName,
				baseUnitName: item.baseUnitName
			}))
		)
	);
</script>

<svelte:head>
	<title>Surat Jalan Permintaan #{request.id} · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-2 print:hidden">
		<BackButton
			href={resolve('/(app)/stok/permintaan/[id]', { id: String(request.id) })}
			label="Permintaan"
		/>
		<Button variant="secondary" onclick={() => window.print()}>
			<PrinterIcon />
			PDF
		</Button>
	</div>

	<div class="space-y-1">
		<h1 class="text-2xl font-semibold">Surat Jalan</h1>
		<p class="text-sm">Permintaan stok #{request.id}</p>
	</div>

	<dl class="grid gap-4 text-sm sm:grid-cols-2">
		<div>
			<dt class="text-muted-foreground">Dari</dt>
			<dd class="font-medium">{WAREHOUSE_NAME}</dd>
		</div>
		<div>
			<dt class="text-muted-foreground">Kepada</dt>
			<dd class="font-medium">{request.clinicName}</dd>
		</div>
		<div>
			<dt class="text-muted-foreground">Tanggal kirim</dt>
			<dd>{request.shippedAt ? formatDateTime(request.shippedAt) : '-'}</dd>
		</div>
		<div>
			<dt class="text-muted-foreground">Diajukan oleh</dt>
			<dd>{request.requesterName}</dd>
		</div>
	</dl>

	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head>No.</Table.Head>
				<Table.Head>Kode</Table.Head>
				<Table.Head>Nama item</Table.Head>
				<Table.Head>Batch</Table.Head>
				<Table.Head>Kedaluwarsa</Table.Head>
				<Table.Head>Jumlah</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each lines as line, index (line.id)}
				<Table.Row>
					<Table.Cell>{index + 1}</Table.Cell>
					<Table.Cell class="font-mono text-sm">{line.itemCode}</Table.Cell>
					<Table.Cell>{line.itemName}</Table.Cell>
					<Table.Cell class="font-mono text-sm">
						{line.batchNumber === NO_BATCH ? '-' : line.batchNumber}
					</Table.Cell>
					<Table.Cell>{line.expiresOn ? formatCalendarDate(line.expiresOn) : '-'}</Table.Cell>
					<Table.Cell>
						{formatNumber(line.qtyShippedBase)}
						{line.baseUnitName}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>

	<div class="grid grid-cols-2 gap-8 pt-8 text-sm">
		<div class="space-y-16">
			<p>Pengirim</p>
			<p class="border-t pt-1">{request.shipperName ?? ''}</p>
		</div>
		<div class="space-y-16">
			<p>Penerima</p>
			<p class="border-t pt-1">{request.receiverName ?? ''}</p>
		</div>
	</div>
</div>
