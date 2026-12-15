<script lang="ts">
	import { resolve } from '$app/paths';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleActive from '#lib/components/shared/toggle-active.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import ProcedureForm from '#lib/features/procedure/components/procedure-form.svelte';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Id sendiri, supaya form kosong untuk tindakan baru tidak menimpa isian form edit.
	const editForm = ({ name }: (typeof data.procedures)[number]) => ({
		...data.form,
		id: 'ubah',
		data: { name }
	});
</script>

<svelte:head>
	<title>Tindakan · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-4">
	<PageHeader title="Tindakan">
		<FormDialog label="Tambah Tindakan" icon={PlusIcon} title="Tambah tindakan">
			{#snippet children(close)}
				<ProcedureForm data={data.form} onDone={close} />
			{/snippet}
		</FormDialog>
		<ExportButtons report={REPORT.PROCEDURES} total={data.total} />
		<FilterMenu fields={['cari']}>
			<FilterSearch label="Kode atau nama" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada tindakan" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Kode</Table.Head>
					<Table.Head>Nama</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.procedures as procedure, index (procedure.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{procedure.code}</Table.Cell>
						<Table.Cell class="font-medium">{procedure.name}</Table.Cell>
						<Table.Cell>
							<ActiveBadge isActive={procedure.isActive} />
						</Table.Cell>
						<Table.Cell>
							<div class="flex justify-center gap-2">
								<ViewButton
									href={resolve('/(app)/tindakan/[id]', { id: String(procedure.id) })}
									label="Harga"
								/>
								<FormDialog
									label="Edit"
									icon={PencilIcon}
									title="Edit tindakan {procedure.code}"
									tone="warning"
									size="sm"
								>
									{#snippet children(close)}
										<ProcedureForm
											data={editForm(procedure)}
											procedureId={procedure.id}
											onDone={close}
										/>
									{/snippet}
								</FormDialog>
								<ToggleActive
									name={procedure.name}
									isActive={procedure.isActive}
									fields={{ procedureId: procedure.id }}
								/>
							</div>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
