<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import BackButton from '#lib/components/shared/back-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import {
		STOCK_REQUEST_STATUS_LABEL,
		type StockRequestStatus
	} from '#lib/features/stock-request/constants.ts';
	import { formatCalendarDate, formatDateTime, formatNumber } from '#lib/format.ts';
	import { ALL_ROWS } from '#lib/list-query.ts';
	import { lastPage } from '#lib/page-numbers.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const listHref = $derived(`${resolve('/(app)/stok/permintaan')}${page.url.search}`);
	const pageText = $derived(
		data.paging.pageSize === ALL_ROWS
			? 'Semua baris'
			: `${data.paging.page} dari ${lastPage(data.total, data.paging.pageSize)}`
	);
	const rangeText = $derived.by(() => {
		const { from, until } = data.filters.range;
		if (!from && !until) return 'Semua tanggal';
		return `${from ? formatCalendarDate(from) : '...'} s.d. ${until ? formatCalendarDate(until) : '...'}`;
	});
	const summary = $derived([
		{ label: 'Halaman', value: pageText },
		{ label: 'Jumlah permintaan', value: formatNumber(data.total) },
		{
			label: 'Status',
			value: data.filters.status ? STOCK_REQUEST_STATUS_LABEL[data.filters.status] : 'Semua status'
		},
		{ label: 'IHC', value: data.filters.clinicName ?? 'Semua IHC' },
		{ label: 'Tanggal diajukan', value: rangeText },
		{ label: 'Nomor permintaan', value: data.filters.search || 'Semua' }
	]);

	// Dibuka dari tombol PDF di daftar, jadi dialog cetak langsung muncul.
	$effect(() => {
		window.print();
	});
</script>

<svelte:head>
	<title>Cetak Permintaan Stok · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-2 print:hidden">
		<BackButton href={listHref} label="Permintaan Stok" />
		<Button variant="secondary" onclick={() => window.print()}>
			<PrinterIcon />
			PDF
		</Button>
	</div>

	<div class="space-y-1">
		<h1 class="text-2xl font-semibold">Permintaan Stok</h1>
		<p class="text-sm">Dicetak {formatDateTime(new Date())}</p>
	</div>

	<dl class="grid gap-4 text-sm sm:grid-cols-3">
		{#each summary as item (item.label)}
			<div>
				<dt class="text-muted-foreground">{item.label}</dt>
				<dd class="font-medium">{item.value}</dd>
			</div>
		{/each}
	</dl>

	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head>No.</Table.Head>
				<Table.Head>Nomor permintaan</Table.Head>
				<Table.Head>IHC</Table.Head>
				<Table.Head>Diajukan</Table.Head>
				<Table.Head>Jumlah item</Table.Head>
				<Table.Head>Status</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each data.requests as request, index (request.id)}
				<Table.Row>
					<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
					<Table.Cell class="font-mono text-sm">{request.number}</Table.Cell>
					<Table.Cell>{request.clinicName}</Table.Cell>
					<Table.Cell>
						<p>{formatDateTime(request.requestedAt)}</p>
						<p class="text-xs text-muted-foreground">{request.requesterName}</p>
					</Table.Cell>
					<Table.Cell>{formatNumber(request.itemCount)}</Table.Cell>
					<Table.Cell>
						{STOCK_REQUEST_STATUS_LABEL[request.status as StockRequestStatus]}
					</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Row>
					<Table.Cell colspan={6} class="text-muted-foreground">Tidak ada permintaan.</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
