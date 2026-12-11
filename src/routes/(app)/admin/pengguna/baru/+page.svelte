<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import {
		ROLE_LABEL,
		ROLE_SCOPE_KIND,
		SCOPE_KIND,
		type Role
	} from '#lib/features/account/constants.ts';
	import { createUserSchema } from '#lib/features/account/schema.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(createUserSchema) }
	);
	const { form: formData, enhance, message, submitting } = form;

	const needsCompany = $derived(ROLE_SCOPE_KIND[$formData.role] === SCOPE_KIND.COMPANY);
	const companyLabel = $derived(
		data.companies.find((company) => company.companyId === $formData.companyId)?.companyName ??
			'Pilih perusahaan'
	);
</script>

<svelte:head>
	<title>Tambah pengguna · IHC</title>
</svelte:head>

<Card.Root class="mx-auto max-w-xl">
	<Card.Header>
		<Card.Title>Tambah pengguna</Card.Title>
	</Card.Header>
	<Card.Content>
		<form method="POST" class="space-y-4" use:enhance>
			{#if $message}
				<Alert.Root variant="destructive">
					<Alert.Description>{$message}</Alert.Description>
				</Alert.Root>
			{/if}
			<Form.Field {form} name="name">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Nama</Form.Label>
						<Input {...props} bind:value={$formData.name} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
			<Form.Field {form} name="email">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Email</Form.Label>
						<Input {...props} type="email" bind:value={$formData.email} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
			<Form.Field {form} name="password">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Password awal</Form.Label>
						<Input
							{...props}
							type="password"
							autocomplete="new-password"
							bind:value={$formData.password}
						/>
					{/snippet}
				</Form.Control>
				<Form.Description>Minimal 12 karakter.</Form.Description>
				<Form.FieldErrors />
			</Form.Field>
			<Form.Field {form} name="role">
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
				<Form.Field {form} name="companyId">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Perusahaan</Form.Label>
							<Select.Root type="single" name={props.name} bind:value={$formData.companyId}>
								<Select.Trigger {...props} class="w-full">{companyLabel}</Select.Trigger>
								<Select.Content>
									{#each data.companies as company (company.companyId)}
										<Select.Item value={company.companyId} label={company.companyName} />
									{:else}
										<p class="p-2 text-sm text-muted-foreground">Belum ada klinik aktif.</p>
									{/each}
								</Select.Content>
							</Select.Root>
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
			{/if}
			<div class="flex gap-2">
				<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
				<Button href="/admin/pengguna" variant="outline">Batal</Button>
			</div>
		</form>
	</Card.Content>
</Card.Root>
