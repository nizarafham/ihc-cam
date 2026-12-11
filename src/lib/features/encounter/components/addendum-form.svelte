<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { addendumSchema, type AddendumInput } from '../schema.ts';

	let { data }: { data: SuperValidated<AddendumInput> } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(addendumSchema),
			applyAction: 'never',
			confirm: { title: 'Tambah addendum?', label: 'Tambah addendum' }
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/addendum" class="space-y-4" use:enhance>
	<Form.Field {form} name="text">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Isi addendum</Form.Label>
				<Textarea {...props} bind:value={$formData.text} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="reason">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Alasan addendum</Form.Label>
				<Input {...props} bind:value={$formData.reason} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Tambah addendum'}
	</Form.Button>
</form>
