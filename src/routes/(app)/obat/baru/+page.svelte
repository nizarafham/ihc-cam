<script lang="ts">
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import ItemFields from '#lib/features/catalog/components/item-fields.svelte';
	import { itemSchema } from '#lib/features/catalog/schema.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = actionForm(
		untrack(() => data.form),
		{
			validators: zod4Client(itemSchema),
			confirm: { title: 'Tambah item ini?', label: 'Tambah item' },
			redirectText: 'Item ditambahkan.'
		}
	);
	const { enhance, submitting } = form;
</script>

<svelte:head>
	<title>Tambah item · IHC</title>
</svelte:head>

<Card.Root class="mx-auto max-w-2xl">
	<Card.Header>
		<Card.Title>Tambah obat atau BHP</Card.Title>
	</Card.Header>
	<Card.Content>
		<form method="POST" class="space-y-4" use:enhance>
			<ItemFields {form} units={data.units} />
			<div class="flex gap-2">
				<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
				<Button href={resolve('/(app)/obat')} variant="secondary">Batal</Button>
			</div>
		</form>
	</Card.Content>
</Card.Root>
