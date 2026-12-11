<script lang="ts">
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import ItemFields from '#lib/features/catalog/components/item-fields.svelte';
	import { itemSchema } from '#lib/features/catalog/schema.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(itemSchema) }
	);
	const { enhance, message, submitting } = form;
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
			{#if $message}
				<Alert.Root variant="destructive">
					<Alert.Description>{$message}</Alert.Description>
				</Alert.Root>
			{/if}
			<ItemFields {form} units={data.units} />
			<div class="flex gap-2">
				<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
				<Button href={resolve('/(app)/obat')} variant="outline">Batal</Button>
			</div>
		</form>
	</Card.Content>
</Card.Root>
