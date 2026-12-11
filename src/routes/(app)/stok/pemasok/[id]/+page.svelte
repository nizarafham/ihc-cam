<script lang="ts">
	import { enhance as kitEnhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import ToggleLabel from '#lib/components/shared/toggle-label.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import SupplierFields from '#lib/features/purchasing/components/supplier-fields.svelte';
	import { supplierSchema } from '#lib/features/purchasing/schema.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(supplierSchema), resetForm: false }
	);
	const { enhance, message, submitting } = form;
</script>

<svelte:head>
	<title>{data.supplier.name} · Pemasok · IHC</title>
</svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<PageHeader
		title={data.supplier.name}
		back={{ href: resolve('/(app)/stok/pemasok'), label: 'Pemasok' }}
	>
		<Badge variant={data.supplier.isActive ? 'outline' : 'secondary'}>
			{data.supplier.isActive ? 'Aktif' : 'Nonaktif'}
		</Badge>
		<form method="POST" action="?/ubahStatus" use:kitEnhance>
			<input type="hidden" name="isActive" value={String(!data.supplier.isActive)} />
			<Button type="submit" variant="outline" size="sm">
				<ToggleLabel isActive={data.supplier.isActive} />
			</Button>
		</form>
	</PageHeader>

	{#if actionData?.notice}
		<Alert.Root>
			<Alert.Description>{actionData.notice}</Alert.Description>
		</Alert.Root>
	{/if}

	<Card.Root>
		<Card.Content>
			<form method="POST" action="?/simpan" class="space-y-4" use:enhance>
				{#if $message}
					<Alert.Root>
						<Alert.Description>{$message}</Alert.Description>
					</Alert.Root>
				{/if}
				<SupplierFields {form} />
				<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>
</div>
