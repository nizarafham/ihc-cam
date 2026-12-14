<script lang="ts">
	import { resolve } from '$app/paths';
	import PencilIcon from '@lucide/svelte/icons/pencil';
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
	import SupplierForm from '#lib/features/purchasing/components/supplier-form.svelte';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Id sendiri, supaya form kosong untuk pemasok baru tidak menimpa isian form edit.
	const editForm = ({ name, phone, address }: (typeof data.suppliers)[number]) => ({
		...data.form,
		id: 'ubah',
		data: { name, phone: phone ?? '', address: address ?? '' }
	});
</script>

<svelte:head>
	<title>Pemasok · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-4">
	<PageHeader title="Pemasok" back={{ href: resolve('/(app)/obat'), label: 'Obat dan BHP' }}>
		<FormDialog label="Tambah Pemasok" icon={PlusIcon} title="Tambah pemasok">
			{#snippet children(close)}
				<SupplierForm data={data.form} onDone={close} />
			{/snippet}
		</FormDialog>
		<ExportButtons report={REPORT.SUPPLIERS} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada pemasok" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Nama</Table.Head>
					<Table.Head>Telepon</Table.Head>
					<Table.Head>Alamat</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.suppliers as supplier, index (supplier.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-medium">{supplier.name}</Table.Cell>
						<Table.Cell>{supplier.phone ?? '-'}</Table.Cell>
						<Table.Cell class="max-w-xs truncate">{supplier.address ?? '-'}</Table.Cell>
						<Table.Cell>
							<ActiveBadge isActive={supplier.isActive} />
						</Table.Cell>
						<Table.Cell>
							<div class="flex justify-center gap-2">
								<FormDialog
									label="Edit"
									icon={PencilIcon}
									title="Edit pemasok"
									tone="warning"
									size="sm"
								>
									{#snippet children(close)}
										<SupplierForm
											data={editForm(supplier)}
											supplierId={supplier.id}
											onDone={close}
										/>
									{/snippet}
								</FormDialog>
								<ToggleActive
									name={supplier.name}
									isActive={supplier.isActive}
									fields={{ supplierId: supplier.id }}
								/>
							</div>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
