<script lang="ts">
	import { enhance as kitEnhance } from '$app/forms';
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
	import { clinicSchema } from '#lib/features/account/schema.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const clinicForm = superForm(
		untrack(() => data.form),
		{
			validators: zod4Client(clinicSchema),
			resetForm: true
		}
	);
	const { form: formData, enhance, message, submitting } = clinicForm;
</script>

<svelte:head>
	<title>Klinik · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader title="Klinik IHC" />

	{#if actionData?.notice}
		<Alert.Root>
			<Alert.Description>{actionData.notice}</Alert.Description>
		</Alert.Root>
	{/if}

	{#if data.total === 0}
		<EmptyState title="Belum ada klinik" />
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>ID perusahaan</Table.Head>
					<Table.Head>Perusahaan</Table.Head>
					<Table.Head>Klinik</Table.Head>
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
							<Badge variant={clinic.isActive ? 'outline' : 'destructive'}>
								{clinic.isActive ? 'Aktif' : 'Nonaktif'}
							</Badge>
						</Table.Cell>
						<Table.Cell>
							<form method="POST" action="?/ubahStatus" use:kitEnhance>
								<input type="hidden" name="clinicId" value={clinic.id} />
								<input type="hidden" name="isActive" value={String(!clinic.isActive)} />
								<Button type="submit" variant="outline" size="sm">
									<ToggleLabel isActive={clinic.isActive} />
								</Button>
							</form>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}

	<Card.Root class="mx-auto w-full max-w-xl">
		<Card.Header>
			<Card.Title>Tambah klinik</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/tambah" class="space-y-4" use:enhance>
				{#if $message}
					<Alert.Root>
						<Alert.Description>{$message}</Alert.Description>
					</Alert.Root>
				{/if}
				<Form.Field form={clinicForm} name="companyId">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>ID perusahaan (medicalcitra)</Form.Label>
							<Input {...props} bind:value={$formData.companyId} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
				<Form.Field form={clinicForm} name="companyName">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Nama perusahaan</Form.Label>
							<Input {...props} bind:value={$formData.companyName} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
				<Form.Field form={clinicForm} name="name">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Nama klinik</Form.Label>
							<Input {...props} bind:value={$formData.name} />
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
</div>
