<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperForm } from 'sveltekit-superforms';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { SupplierInput } from '../schema.ts';

	let { form }: { form: SuperForm<SupplierInput> } = $props();
	// Instance superForm dibuat sekali oleh halaman dan tidak pernah diganti.
	const { form: formData } = untrack(() => form);
</script>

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
