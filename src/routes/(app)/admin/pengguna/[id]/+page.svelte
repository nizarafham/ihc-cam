<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance as kitEnhance } from '$app/forms';
	import BanIcon from '@lucide/svelte/icons/ban';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import {
		ROLE_LABEL,
		ROLE_SCOPE_KIND,
		SCOPE_KIND,
		type Role
	} from '#lib/features/account/constants.ts';
	import { accessSchema } from '#lib/features/account/schema.ts';
	import { formatDateTime } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const accessForm = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(accessSchema) }
	);
	const { form: formData, enhance, message, submitting } = accessForm;

	let sort = $state.raw(DEFAULT_SORT);
	const accessRows = $derived(numberRows(data.access, sort));

	const needsCompany = $derived(ROLE_SCOPE_KIND[$formData.role] === SCOPE_KIND.COMPANY);
	const companyLabel = $derived(
		data.companies.find((company) => company.companyId === $formData.companyId)?.companyName ??
			'Pilih perusahaan'
	);
</script>

<svelte:head>
	<title>{data.user.name} · Pengguna · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader
		title={data.user.name}
		subtitle={data.user.email}
		back={{ href: resolve('/(app)/admin/pengguna'), label: 'Pengguna' }}
	/>

	{#if actionData?.notice}
		<Alert.Root>
			<Alert.Description>{actionData.notice}</Alert.Description>
		</Alert.Root>
	{/if}

	<Card.Root>
		<Card.Header>
			<Card.Title>Status akun</Card.Title>
			<Card.Description>Dibuat {formatDateTime(data.user.createdAt)}</Card.Description>
		</Card.Header>
		<Card.Content class="flex items-center gap-4">
			<Badge variant={data.user.isActive ? 'outline' : 'destructive'}>
				{data.user.isActive ? 'Aktif' : 'Nonaktif'}
			</Badge>
			{#if data.canManage}
				<form
					method="POST"
					action={data.user.isActive ? '?/nonaktifkan' : '?/aktifkan'}
					use:kitEnhance
				>
					<Button type="submit" variant={data.user.isActive ? 'destructive' : 'outline'} size="sm">
						{data.user.isActive ? 'Nonaktifkan akun' : 'Aktifkan akun'}
					</Button>
				</form>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Akses</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-6">
			{#if data.access.length === 0}
				<p class="text-sm text-muted-foreground">Belum ada akses dalam cakupan Anda.</p>
			{:else}
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								{sort}
								onSort={(next: Sort) => (sort = next)}
							/>
							<Table.Head>Role</Table.Head>
							<Table.Head>Perusahaan</Table.Head>
							<Table.Head>Aksi</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each accessRows as { row: access, no } (`${access.role}:${access.companyId}`)}
							<Table.Row>
								<Table.Cell>{no}</Table.Cell>
								<Table.Cell>{ROLE_LABEL[access.role]}</Table.Cell>
								<Table.Cell>{access.companyName ?? 'Semua'}</Table.Cell>
								<Table.Cell>
									{#if data.roles.includes(access.role)}
										<form method="POST" action="?/cabutAkses" use:kitEnhance>
											<input type="hidden" name="role" value={access.role} />
											<input type="hidden" name="companyId" value={access.companyId ?? ''} />
											<Button type="submit" variant="outline" size="sm">
												<BanIcon />
												Cabut
											</Button>
										</form>
									{/if}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/if}

			{#if data.roles.length > 0 && data.user.isActive}
				<form method="POST" action="?/beriAkses" class="space-y-4" use:enhance>
					<h2 class="font-medium">Beri akses</h2>
					{#if $message}
						<Alert.Root>
							<Alert.Description>{$message}</Alert.Description>
						</Alert.Root>
					{/if}
					<Form.Field form={accessForm} name="role">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Role</Form.Label>
								<Select.Root
									type="single"
									name={props.name}
									value={$formData.role}
									onValueChange={(value) => ($formData.role = value as Role)}
								>
									<Select.Trigger {...props} class="w-full">
										{ROLE_LABEL[$formData.role]}
									</Select.Trigger>
									<Select.Content>
										{#each data.roles as role (role)}
											<Select.Item value={role} label={ROLE_LABEL[role]} />
										{/each}
									</Select.Content>
								</Select.Root>
							{/snippet}
						</Form.Control>
						<Form.FieldErrors />
					</Form.Field>
					{#if needsCompany}
						<Form.Field form={accessForm} name="companyId">
							<Form.Control>
								{#snippet children({ props })}
									<Form.Label>Perusahaan</Form.Label>
									<Select.Root type="single" name={props.name} bind:value={$formData.companyId}>
										<Select.Trigger {...props} class="w-full">{companyLabel}</Select.Trigger>
										<Select.Content>
											{#each data.companies as company (company.companyId)}
												<Select.Item value={company.companyId} label={company.companyName} />
											{/each}
										</Select.Content>
									</Select.Root>
								{/snippet}
							</Form.Control>
							<Form.FieldErrors />
						</Form.Field>
					{/if}
					<Form.Button disabled={$submitting}>
						{$submitting ? 'Menyimpan...' : 'Beri akses'}
					</Form.Button>
				</form>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
