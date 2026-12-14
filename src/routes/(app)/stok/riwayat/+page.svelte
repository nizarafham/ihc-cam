<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import {
		LEDGER_TXN_LABEL,
		NO_BATCH,
		REFERENCE_LABEL,
		type LedgerTxnType,
		type ReferenceType
	} from '#lib/features/inventory/constants.ts';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sort = $derived(data.paging.sort);
	const locationOptions = $derived(
		data.locations.map((location) => ({ value: String(location.id), label: location.name }))
	);
	// Filter item datang dari tombol Riwayat di halaman stok.
	const itemId = $derived(page.url.searchParams.get('item'));

	function referenceText(type: string | null, number: string | null) {
		if (!type || !number) return null;
		return `${REFERENCE_LABEL[type as ReferenceType]} ${number}`;
	}
</script>

<svelte:head>
	<title>Riwayat Stok · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Riwayat Stok" back={{ href: resolve('/(app)/stok'), label: 'Stok' }}>
		<ExportButtons report={REPORT.LEDGER} total={data.total} />
		<FilterMenu fields={['lokasi', 'item']}>
			<FilterSelect
				name="lokasi"
				label="Lokasi"
				options={locationOptions}
				allLabel="Semua lokasi"
			/>
			{#if itemId}<input type="hidden" name="item" value={itemId} />{/if}
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada riwayat" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<DateHead label="Waktu" {sort} />
					<Table.Head>Lokasi</Table.Head>
					<Table.Head>Item</Table.Head>
					<Table.Head>Batch</Table.Head>
					<Table.Head>Jenis</Table.Head>
					<Table.Head>Jumlah</Table.Head>
					<Table.Head>Keterangan</Table.Head>
					<Table.Head>Pelaku</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.entries as entry, index (entry.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>{formatDateTime(entry.createdAt)}</Table.Cell>
						<Table.Cell>{entry.locationName}</Table.Cell>
						<Table.Cell>
							<p>{entry.itemName}</p>
							<p class="font-mono text-xs text-muted-foreground">{entry.itemCode}</p>
						</Table.Cell>
						<Table.Cell class="font-mono text-sm">
							{entry.batchNumber === NO_BATCH ? '-' : entry.batchNumber}
						</Table.Cell>
						<Table.Cell>{LEDGER_TXN_LABEL[entry.txnType as LedgerTxnType]}</Table.Cell>
						<Table.Cell>
							{entry.qtyDelta > 0 ? '+' : ''}{formatNumber(entry.qtyDelta)}
							{entry.baseUnitName}
						</Table.Cell>
						<Table.Cell class="max-w-xs text-sm whitespace-normal">
							{#if referenceText(entry.referenceType, entry.referenceNumber)}
								<p>{referenceText(entry.referenceType, entry.referenceNumber)}</p>
							{/if}
							{#if entry.reason}
								<p class="text-muted-foreground">{entry.reason}</p>
							{/if}
						</Table.Cell>
						<Table.Cell>{entry.actorName}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
