<script lang="ts">
	import { resolve } from '$app/paths';
	import HistoryIcon from '@lucide/svelte/icons/history';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterNumber from '#lib/components/shared/filter-number.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ItemPhoto from '#lib/features/catalog/components/item-photo.svelte';
	import {
		NO_BATCH,
		STOCK_CONDITION_LABEL,
		STOCK_MANAGER_ROLES
	} from '#lib/features/inventory/constants.ts';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canManage = $derived(STOCK_MANAGER_ROLES.some((role) => data.roles.includes(role)));
	const locationId = $derived(data.location ? String(data.location.id) : '');
	const conditionOptions = Object.entries(STOCK_CONDITION_LABEL).map(([value, label]) => ({
		value,
		label
	}));
	const locationOptions = $derived(
		data.locations.map((location) => ({ value: String(location.id), label: location.name }))
	);

	function historyHref(itemId: number) {
		const query = new URLSearchParams({ lokasi: locationId, item: String(itemId) });
		return `${resolve('/(app)/stok/riwayat')}?${query}`;
	}
</script>

<svelte:head>
	<title>Stok · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Stok" subtitle={data.location?.name}>
		{#if canManage}
			<Button href={resolve('/(app)/stok/menipis')} variant="secondary">
				<TriangleAlertIcon />
				Stok Menipis
			</Button>
			<Button href={resolve('/(app)/stok/riwayat')} variant="secondary">
				<HistoryIcon />
				Riwayat Stok
			</Button>
			<Button href={resolve('/(app)/stok/penyesuaian')}>
				<PlusIcon />
				Stok Awal dan Penyesuaian
			</Button>
		{/if}
		<ExportButtons report={REPORT.STOCK} total={data.total} />
		{#if data.locations.length > 0}
			<FilterMenu fields={['lokasi', 'cari', 'kondisi', 'kurang']}>
				{#if data.locations.length > 1}
					<FilterSelect
						name="lokasi"
						label="Lokasi"
						options={locationOptions}
						selected={locationId}
					/>
				{/if}
				<FilterSearch label="Kode atau nama item" />
				<FilterSelect
					name="kondisi"
					label="Kondisi stok"
					options={conditionOptions}
					allLabel="Semua kondisi"
				/>
				<FilterNumber name="kurang" label="Saldo kurang dari (satuan dasar)" />
			</FilterMenu>
		{/if}
	</PageHeader>

	{#if data.locations.length === 0}
		<EmptyState title="Akun Anda belum ditugaskan ke IHC. Hubungi Admin IHC." />
	{:else if data.total === 0}
		<EmptyState title="Belum ada stok" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Foto</Table.Head>
					<Table.Head>Item</Table.Head>
					<Table.Head>Saldo</Table.Head>
					<Table.Head>Batch dan kedaluwarsa</Table.Head>
					{#if canManage}<Table.Head>Aksi</Table.Head>{/if}
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.rows as row, index (row.itemId)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							<ItemPhoto itemId={row.itemId} name={row.name} version={row.photoVersion} />
						</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{row.name}</p>
							<p class="font-mono text-xs text-muted-foreground">{row.code}</p>
							{#if !row.isActive}<ActiveBadge isActive={false} />{/if}
						</Table.Cell>
						<Table.Cell>
							<p>{formatNumber(row.qty)} {row.baseUnitName}</p>
							{#if row.minQty !== null}
								<p class="text-xs text-muted-foreground">min {formatNumber(row.minQty)}</p>
							{/if}
							{#if row.isLow}
								<StatusBadge tone="warning">Menipis</StatusBadge>
							{/if}
						</Table.Cell>
						<Table.Cell>
							<ul class="space-y-1 text-sm">
								{#each row.batches as batch (batch.batchId)}
									<li class="flex flex-wrap items-center justify-center gap-2">
										{#if batch.batchNumber === NO_BATCH}
											<span class="text-muted-foreground">Tanpa batch</span>
										{:else}
											<span class="font-mono">{batch.batchNumber}</span>
											<span class="text-muted-foreground">
												ED {batch.expiresOn ? formatCalendarDate(batch.expiresOn) : '-'}
											</span>
										{/if}
										<span>{formatNumber(batch.qty)}</span>
										{#if batch.isExpired}
											<StatusBadge tone="danger">Kedaluwarsa</StatusBadge>
										{:else if batch.isExpiringSoon}
											<StatusBadge tone="warning">Segera kedaluwarsa</StatusBadge>
										{/if}
									</li>
								{:else}
									<li class="text-muted-foreground">Habis</li>
								{/each}
							</ul>
						</Table.Cell>
						{#if canManage}
							<Table.Cell>
								<Button href={historyHref(row.itemId)} variant="secondary" size="sm">
									<HistoryIcon />
									Riwayat
								</Button>
							</Table.Cell>
						{/if}
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
