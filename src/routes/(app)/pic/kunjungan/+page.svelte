<script lang="ts">
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import OutcomeBadge from '#lib/features/encounter/components/outcome-badge.svelte';
	import { formatCalendarDate, formatTimeRange } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sort = $derived(data.paging.sort);
</script>

<svelte:head>
	<title>Kunjungan IHC · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Kunjungan IHC">
		<ExportButtons report={REPORT.PIC_VISITS} total={data.total} />
		<FilterMenu fields={['cari']}>
			<FilterSearch label="NIK atau nama" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada kunjungan" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Karyawan</Table.Head>
					<DateHead label="Tanggal" {sort} />
					<Table.Head>Hasil</Table.Head>
					<Table.Head>Istirahat</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.visits as visit, index (visit.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{visit.patientName}</p>
							<p class="text-xs text-muted-foreground">
								{visit.employeeNumber ?? 'Tanpa NIK'}{visit.department
									? ` · ${visit.department}`
									: ''}
							</p>
						</Table.Cell>
						<Table.Cell>{formatTimeRange(visit.checkedInAt, visit.endedAt)}</Table.Cell>
						<Table.Cell>
							{#if visit.outcome}<OutcomeBadge outcome={visit.outcome} />{:else}-{/if}
						</Table.Cell>
						<Table.Cell>
							{#if visit.rest}
								<p>{visit.rest.restDays} hari</p>
								<p class="text-xs text-muted-foreground">
									{formatCalendarDate(visit.rest.restFrom)} s.d. {formatCalendarDate(
										visit.rest.restUntil
									)}
								</p>
							{:else}
								-
							{/if}
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
