<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Stok Menipis · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Stok Menipis" back={{ href: resolve('/(app)/stok'), label: 'Stok' }} />

	{#if data.total === 0}
		<EmptyState title="Tidak ada stok menipis" />
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Lokasi</Table.Head>
					<Table.Head>Item</Table.Head>
					<Table.Head>Saldo</Table.Head>
					<Table.Head>Minimum</Table.Head>
					<Table.Head>Kurang</Table.Head>
					<Table.Head>Aksi</Table.Head>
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
						<Table.Cell>
							<ViewButton href={resolve('/(app)/obat/[id]', { id: String(row.itemId) })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
