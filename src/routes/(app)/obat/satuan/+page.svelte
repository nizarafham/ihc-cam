<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleActive from '#lib/components/shared/toggle-active.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import UnitForm from '#lib/features/catalog/components/unit-form.svelte';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Satuan · Obat dan BHP · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-4">
	<PageHeader title="Satuan" back={{ href: resolve('/(app)/obat'), label: 'Obat dan BHP' }}>
		<FormDialog label="Tambah Satuan" icon={PlusIcon} title="Tambah satuan">
			{#snippet children(close)}
				<UnitForm data={data.form} onDone={close} />
			{/snippet}
		</FormDialog>
		<ExportButtons report={REPORT.UNITS} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada satuan" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Nama</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.units as unit, index (unit.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>{unit.name}</Table.Cell>
						<Table.Cell>
							<ActiveBadge isActive={unit.isActive} />
						</Table.Cell>
						<Table.Cell>
							<ToggleActive
								name="satuan {unit.name}"
								isActive={unit.isActive}
								fields={{ unitId: unit.id }}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
