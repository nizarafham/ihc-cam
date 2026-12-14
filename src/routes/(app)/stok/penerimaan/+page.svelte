<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { RECEIPT_RECORDER_ROLES } from '#lib/features/purchasing/constants.ts';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canRecord = $derived(RECEIPT_RECORDER_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);
</script>

<svelte:head>
	<title>Penerimaan Barang · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Penerimaan Barang">
		{#if canRecord}
			<Button href={resolve('/(app)/stok/penerimaan/baru')}>
				<PlusIcon />
				Catat Penerimaan
			</Button>
		{/if}
		<ExportButtons report={REPORT.RECEIPTS} total={data.total} />
		<FilterMenu fields={['cari']}>
			<FilterSearch label="Pemasok" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada penerimaan" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Nomor penerimaan</Table.Head>
					<DateHead label="Tanggal terima" {sort} />
					<Table.Head>Pemasok</Table.Head>
					<Table.Head>Jumlah barang</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.receipts as receipt, index (receipt.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{receipt.number}</Table.Cell>
						<Table.Cell>{formatCalendarDate(receipt.receivedOn)}</Table.Cell>
						<Table.Cell class="font-medium">{receipt.supplierName}</Table.Cell>
						<Table.Cell>
							{receipt.quantities
								.map((quantity) => `${formatNumber(quantity.qty)} ${quantity.unitName}`)
								.join(', ')}
						</Table.Cell>
						<Table.Cell>
							<ViewButton
								href={resolve('/(app)/stok/penerimaan/[nomor]', { nomor: receipt.number })}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
