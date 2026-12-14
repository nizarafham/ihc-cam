<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import RulerIcon from '@lucide/svelte/icons/ruler';
	import StoreIcon from '@lucide/svelte/icons/store';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import InfoTip from '#lib/components/shared/info-tip.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ItemPhoto from '#lib/features/catalog/components/item-photo.svelte';
	import {
		BATCH_HELP,
		ITEM_TYPE_LABEL,
		ITEM_TYPES,
		type ItemType
	} from '#lib/features/catalog/constants.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const typeOptions = ITEM_TYPES.map((type) => ({ value: type, label: ITEM_TYPE_LABEL[type] }));
</script>

<svelte:head>
	<title>Obat dan BHP · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Obat dan BHP">
		<Button href={resolve('/(app)/obat/satuan')} variant="secondary">
			<RulerIcon />
			Satuan
		</Button>
		<Button href={resolve('/(app)/stok/pemasok')} variant="secondary">
			<StoreIcon />
			Pemasok
		</Button>
		<Button href={resolve('/(app)/obat/baru')}>
			<PlusIcon />
			Tambah Item
		</Button>
		<ExportButtons report={REPORT.ITEMS} total={data.total} />
		<FilterMenu fields={['jenis', 'cari']}>
			<FilterSelect name="jenis" label="Jenis" options={typeOptions} allLabel="Semua jenis" />
			<FilterSearch label="Kode, nama, atau nama generik" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada item" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Foto</Table.Head>
					<Table.Head>Kode</Table.Head>
					<Table.Head>Nama</Table.Head>
					<Table.Head>Jenis</Table.Head>
					<Table.Head>Satuan dasar</Table.Head>
					<Table.Head>
						<span class="inline-flex items-center gap-1">
							Batch
							<InfoTip label="batch" text={BATCH_HELP} />
						</span>
					</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.items as item, index (item.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							<ItemPhoto itemId={item.id} name={item.name} version={item.photoVersion} />
						</Table.Cell>
						<Table.Cell class="font-mono text-sm">{item.code}</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{item.name}</p>
							{#if item.genericName}
								<p class="text-sm text-muted-foreground">{item.genericName}</p>
							{/if}
						</Table.Cell>
						<Table.Cell>{ITEM_TYPE_LABEL[item.itemType as ItemType]}</Table.Cell>
						<Table.Cell>{item.baseUnitName}</Table.Cell>
						<Table.Cell>{item.requiresBatch ? 'Ya' : '-'}</Table.Cell>
						<Table.Cell>
							<ActiveBadge isActive={item.isActive} />
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={resolve('/(app)/obat/[id]', { id: String(item.id) })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
