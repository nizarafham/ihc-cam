<script lang="ts">
	import { enhance as kitEnhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleLabel from '#lib/components/shared/toggle-label.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { unitSchema } from '#lib/features/catalog/schema.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(unitSchema), resetForm: true }
	);
	const { form: formData, enhance, message, submitting } = form;
</script>

<svelte:head>
	<title>Satuan · Obat dan BHP · IHC</title>
</svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<PageHeader title="Satuan" back={{ href: resolve('/(app)/obat'), label: 'Obat dan BHP' }} />

	{#if actionData?.notice}
		<Alert.Root>
			<Alert.Description>{actionData.notice}</Alert.Description>
		</Alert.Root>
	{/if}

	<Card.Root>
		<Card.Header>
			<Card.Title>Tambah satuan</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/tambah" class="space-y-4" use:enhance>
				{#if $message}
					<Alert.Root>
						<Alert.Description>{$message}</Alert.Description>
					</Alert.Root>
				{/if}
				<Form.Field {form} name="name">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Nama satuan</Form.Label>
							<Input {...props} bind:value={$formData.name} placeholder="Contoh: tablet" />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
				<Form.Button disabled={$submitting}>
					<PlusIcon />
					{$submitting ? 'Menyimpan...' : 'Tambah'}
				</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>

	{#if data.total === 0}
		<EmptyState title="Belum ada satuan" />
	{:else}
		<Table.Root>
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
							<Badge variant={unit.isActive ? 'outline' : 'secondary'}>
								{unit.isActive ? 'Aktif' : 'Nonaktif'}
							</Badge>
						</Table.Cell>
						<Table.Cell>
							<form method="POST" action="?/ubahStatus" use:kitEnhance>
								<input type="hidden" name="unitId" value={unit.id} />
								<input type="hidden" name="isActive" value={String(!unit.isActive)} />
								<Button type="submit" variant="outline" size="sm">
									<ToggleLabel isActive={unit.isActive} />
								</Button>
							</form>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
