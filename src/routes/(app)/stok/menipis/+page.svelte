<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { CATALOG_MANAGER_ROLES } from '#lib/features/catalog/constants.ts';
	import { formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canOpenItem = $derived(CATALOG_MANAGER_ROLES.some((role) => data.roles.includes(role)));
</script>

<svelte:head>
	<title>Stok Menipis · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Stok Menipis" back={{ href: resolve('/(app)/stok'), label: 'Stok' }}>
		<ExportButtons report={REPORT.LOW_STOCK} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Tidak ada stok menipis" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Lokasi</Table.Head>
					<Table.Head>Item</Table.Head>
					<Table.Head>Saldo</Table.Head>
					<Table.Head>Minimum</Table.Head>
					<Table.Head>Kurang</Table.Head>
					{#if canOpenItem}<Table.Head>Aksi</Table.Head>{/if}
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.rows as row, index (`${row.locationId}:${row.itemId}`)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>{row.locationName}</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{row.name}</p>
							<p class="font-mono text-xs text-muted-foreground">{row.code}</p>
						</Table.Cell>
						<Table.Cell>{formatNumber(row.qty)} {row.baseUnitName}</Table.Cell>
						<Table.Cell>{formatNumber(row.minQty)} {row.baseUnitName}</Table.Cell>
						<Table.Cell class="font-medium">
							{formatNumber(row.minQty - row.qty)}
							{row.baseUnitName}
						</Table.Cell>
						{#if canOpenItem}
							<Table.Cell>
								<ViewButton href={resolve('/(app)/obat/[id]', { id: String(row.itemId) })} />
							</Table.Cell>
						{/if}
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
