<script lang="ts">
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
	import ClinicForm from '#lib/features/account/components/clinic-form.svelte';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Daftar IHC · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-4">
	<PageHeader title="Daftar IHC">
		<FormDialog label="Tambah IHC" icon={PlusIcon} title="Tambah IHC">
			{#snippet children(close)}
				<ClinicForm data={data.form} onDone={close} />
			{/snippet}
		</FormDialog>
		<ExportButtons report={REPORT.CLINICS} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada IHC" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>ID perusahaan</Table.Head>
					<Table.Head>Perusahaan</Table.Head>
					<Table.Head>IHC</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.clinics as clinic, index (clinic.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{clinic.companyId}</Table.Cell>
						<Table.Cell>{clinic.companyName}</Table.Cell>
						<Table.Cell>{clinic.name}</Table.Cell>
						<Table.Cell>
							<ActiveBadge isActive={clinic.isActive} />
						</Table.Cell>
						<Table.Cell>
							<ToggleActive
								name={clinic.name}
								isActive={clinic.isActive}
								fields={{ clinicId: clinic.id }}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
