<script lang="ts">
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatDateTime } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sort = $derived(data.paging.sort);
</script>

<svelte:head>
	<title>Audit Log · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Audit Log">
		<ExportButtons report={REPORT.AUDIT_LOG} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada entri" />
	{:else}
		<ListTable total={data.total} paging={data.paging} allowAll={false}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<DateHead label="Waktu" {sort} />
					<Table.Head>Pelaku</Table.Head>
					<Table.Head>Aksi</Table.Head>
					<Table.Head>Objek</Table.Head>
					<Table.Head>Perusahaan</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.entries as entry, index (entry.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>{formatDateTime(entry.createdAt)}</Table.Cell>
						<Table.Cell>
							{entry.actorName ?? 'Sistem'}
							{#if entry.actorRole}
								<span class="text-muted-foreground">({entry.actorRole})</span>
							{/if}
						</Table.Cell>
						<Table.Cell class="font-mono text-xs">{entry.action}</Table.Cell>
						<Table.Cell class="font-mono text-xs">
							{entry.entityType}:{entry.entityId ?? '-'}
						</Table.Cell>
						<Table.Cell>{entry.companyId ?? '-'}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
