<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import IhcFilter from '#lib/features/account/components/ihc-filter.svelte';
	import ReturnStatusBadge from '#lib/features/stock-return/components/return-status-badge.svelte';
	import {
		SENDER_ROLES,
		STOCK_RETURN_STATUS_LABEL,
		STOCK_RETURN_STATUSES
	} from '#lib/features/stock-return/constants.ts';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import { IHC_PARAM, SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canSend = $derived(SENDER_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);
	const statusOptions = STOCK_RETURN_STATUSES.map((status) => ({
		value: status,
		label: STOCK_RETURN_STATUS_LABEL[status]
	}));
</script>

<svelte:head>
	<title>Retur Stok · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Retur Stok">
		{#if canSend}
			<Button href={resolve('/(app)/stok/retur/baru')}>
				<PlusIcon />
				Buat Retur
			</Button>
		{/if}
		<ExportButtons report={REPORT.STOCK_RETURNS} total={data.total} />
		<FilterMenu fields={['cari', 'status', IHC_PARAM]}>
			<FilterSearch label="Nomor retur" />
			<FilterSelect name="status" label="Status" options={statusOptions} allLabel="Semua status" />
			<IhcFilter companies={data.companies} />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada retur" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Nomor retur</Table.Head>
					<Table.Head>IHC</Table.Head>
					<DateHead label="Dikirim" {sort} />
					<Table.Head>Jumlah barang</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.returns as stockReturn, index (stockReturn.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{stockReturn.number}</Table.Cell>
						<Table.Cell>{stockReturn.clinicName}</Table.Cell>
						<Table.Cell>
							<p>{formatDateTime(stockReturn.sentAt)}</p>
							<p class="text-xs text-muted-foreground">{stockReturn.senderName}</p>
						</Table.Cell>
						<Table.Cell>
							{stockReturn.quantities
								.map((quantity) => `${formatNumber(quantity.qty)} ${quantity.unitName}`)
								.join(', ')}
						</Table.Cell>
						<Table.Cell>
							<ReturnStatusBadge status={stockReturn.status} />
						</Table.Cell>
						<Table.Cell>
							<ViewButton
								href={resolve('/(app)/stok/retur/[nomor]', { nomor: stockReturn.number })}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
