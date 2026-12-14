<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FileSpreadsheetIcon from '@lucide/svelte/icons/file-spreadsheet';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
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
	import RequestStatusBadge from '#lib/features/stock-request/components/request-status-badge.svelte';
	import {
		REQUESTER_ROLES,
		SHIPPED_STATUSES,
		STOCK_REQUEST_STATUS_LABEL,
		STOCK_REQUEST_STATUSES,
		type StockRequestStatus
	} from '#lib/features/stock-request/constants.ts';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import { IHC_PARAM, SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canRequest = $derived(REQUESTER_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);
	// Ekspor memakai query yang sama dengan daftar, jadi isinya sama dengan yang tampil (D-81).
	const excelHref = $derived(`${resolve('/(app)/stok/permintaan/excel')}${page.url.search}`);
	const printHref = $derived(`${resolve('/(app)/stok/permintaan/cetak')}${page.url.search}`);
	const statusOptions = STOCK_REQUEST_STATUSES.map((status) => ({
		value: status,
		label: STOCK_REQUEST_STATUS_LABEL[status]
	}));
</script>

<svelte:head>
	<title>Permintaan Stok · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Permintaan Stok">
		{#if canRequest}
			<Button href={resolve('/(app)/stok/permintaan/baru')}>
				<PlusIcon />
				Buat Permintaan
			</Button>
		{/if}
		{#if data.total > 0}
			<Button href={excelHref} variant="secondary" download>
				<FileSpreadsheetIcon />
				Excel
			</Button>
			<Button href={printHref} variant="secondary">
				<PrinterIcon />
				PDF
			</Button>
		{/if}
		<FilterMenu fields={['cari', 'status', IHC_PARAM]}>
			<FilterSearch label="Nomor permintaan" />
			<FilterSelect name="status" label="Status" options={statusOptions} allLabel="Semua status" />
			<IhcFilter companies={data.companies} />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada permintaan" />
	{:else}
		<ListTable total={data.total} paging={data.paging} allowAll>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Nomor permintaan</Table.Head>
					<Table.Head>IHC</Table.Head>
					<DateHead label="Diajukan" {sort} />
					<Table.Head>Jumlah item</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.requests as request, index (request.id)}
					{@const params = { nomor: request.number }}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{request.number}</Table.Cell>
						<Table.Cell>{request.clinicName}</Table.Cell>
						<Table.Cell>
							<p>{formatDateTime(request.requestedAt)}</p>
							<p class="text-xs text-muted-foreground">{request.requesterName}</p>
						</Table.Cell>
						<Table.Cell>{formatNumber(request.itemCount)}</Table.Cell>
						<Table.Cell><RequestStatusBadge status={request.status} /></Table.Cell>
						<Table.Cell>
							<div class="flex justify-center gap-2">
								<ViewButton href={resolve('/(app)/stok/permintaan/[nomor]', params)} />
								{#if SHIPPED_STATUSES.includes(request.status as StockRequestStatus)}
									<Button
										href={resolve('/(app)/stok/permintaan/[nomor]/surat-jalan', params)}
										variant="secondary"
										size="sm"
									>
										<PrinterIcon />
										PDF
									</Button>
								{/if}
							</div>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
