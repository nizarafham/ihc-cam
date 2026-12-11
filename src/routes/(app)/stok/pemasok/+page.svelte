<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import SupplierFields from '#lib/features/purchasing/components/supplier-fields.svelte';
	import { supplierSchema } from '#lib/features/purchasing/schema.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(supplierSchema), resetForm: true }
	);
	const { enhance, message, submitting } = form;
</script>

<svelte:head>
	<title>Pemasok · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader title="Pemasok" back={{ href: resolve('/(app)/obat'), label: 'Obat dan BHP' }} />

	<Card.Root>
		<Card.Header>
			<Card.Title>Tambah pemasok</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" class="space-y-4" use:enhance>
				{#if $message}
					<Alert.Root>
						<Alert.Description>{$message}</Alert.Description>
					</Alert.Root>
				{/if}
				<SupplierFields {form} />
				<Form.Button disabled={$submitting}>
					<PlusIcon />
					{$submitting ? 'Menyimpan...' : 'Tambah'}
				</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>

	{#if data.total === 0}
		<EmptyState title="Belum ada pemasok" />
	{:else}
		<Table.Root>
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
							<Badge variant={supplier.isActive ? 'outline' : 'secondary'}>
								{supplier.isActive ? 'Aktif' : 'Nonaktif'}
							</Badge>
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={resolve('/(app)/stok/pemasok/[id]', { id: String(supplier.id) })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
