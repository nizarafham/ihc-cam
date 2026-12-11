<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { supplierSchema, type SupplierInput } from '../schema.ts';

	// Tanpa `supplierId` berarti pemasok baru.
	type Props = { data: SuperValidated<SupplierInput>; supplierId?: number; onDone: () => void };

	let { data, supplierId, onDone }: Props = $props();

	const isNew = $derived(supplierId === undefined);
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(supplierSchema),
			confirm: () =>
				isNew
					? { title: 'Tambah pemasok ini?', label: 'Tambah' }
					: { title: 'Simpan perubahan pemasok?', label: 'Simpan' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action={isNew ? '?/tambah' : '?/ubah'} class="space-y-4" use:enhance>
	{#if !isNew}<input type="hidden" name="supplierId" value={supplierId} />{/if}
	<Form.Field {form} name="name">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama pemasok</Form.Label>
				<Input {...props} bind:value={$formData.name} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="phone">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Telepon</Form.Label>
				<Input {...props} type="tel" bind:value={$formData.phone} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="address">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Alamat</Form.Label>
				<Input {...props} bind:value={$formData.address} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
