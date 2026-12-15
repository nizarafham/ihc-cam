<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { EXPIRY_WARNING_DAYS } from '#lib/features/inventory/constants.ts';
	import { expiryText } from '#lib/features/inventory/expiry-text.ts';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Stok Kedaluwarsa · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Stok Kedaluwarsa" back={{ href: resolve('/(app)/stok'), label: 'Stok' }}>
		<ExportButtons report={REPORT.EXPIRING_STOCK} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Tidak ada stok yang kedaluwarsa dalam {EXPIRY_WARNING_DAYS} hari" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Lokasi</Table.Head>
					<Table.Head>Item</Table.Head>
					<Table.Head>Batch</Table.Head>
					<Table.Head>Jumlah</Table.Head>
					<Table.Head>Kedaluwarsa</Table.Head>
					<Table.Head>Status</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.rows as row, index (row.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>{row.locationName}</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{row.name}</p>
							<p class="font-mono text-xs text-muted-foreground">{row.code}</p>
						</Table.Cell>
						<Table.Cell class="font-mono">{row.batchNumber}</Table.Cell>
						<Table.Cell>{formatNumber(row.qty)} {row.baseUnitName}</Table.Cell>
						<Table.Cell>{formatCalendarDate(row.expiresOn)}</Table.Cell>
						<Table.Cell>
							<StatusBadge tone={row.daysLeft < 0 ? 'danger' : 'warning'}>
								{expiryText(row.daysLeft)}
							</StatusBadge>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
