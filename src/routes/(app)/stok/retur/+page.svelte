<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import {
		SENDER_ROLES,
		STOCK_RETURN_STATUS,
		STOCK_RETURN_STATUS_LABEL,
		STOCK_RETURN_STATUSES,
		type StockReturnStatus
	} from '#lib/features/stock-return/constants.ts';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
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
		<FilterMenu fields={['status']}>
			<FilterSelect name="status" label="Status" options={statusOptions} allLabel="Semua status" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada retur" />
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Nomor retur</Table.Head>
					<Table.Head>Klinik</Table.Head>
					<DateHead label="Dikirim" {sort} />
					<Table.Head>Jumlah baris</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.returns as stockReturn, index (stockReturn.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-medium">#{stockReturn.id}</Table.Cell>
						<Table.Cell>{stockReturn.clinicName}</Table.Cell>
						<Table.Cell>
							<p>{formatDateTime(stockReturn.sentAt)}</p>
							<p class="text-xs text-muted-foreground">{stockReturn.senderName}</p>
						</Table.Cell>
						<Table.Cell>{formatNumber(stockReturn.lineCount)}</Table.Cell>
						<Table.Cell>
							<Badge
								variant={stockReturn.status === STOCK_RETURN_STATUS.RECEIVED
									? 'outline'
									: 'secondary'}
							>
								{STOCK_RETURN_STATUS_LABEL[stockReturn.status as StockReturnStatus]}
							</Badge>
						</Table.Cell>
						<Table.Cell>
							<ViewButton
								href={resolve('/(app)/stok/retur/[id]', { id: String(stockReturn.id) })}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
