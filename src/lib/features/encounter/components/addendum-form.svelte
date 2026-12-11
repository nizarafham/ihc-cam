<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { addendumSchema, type AddendumInput } from '../schema.ts';

	let { data }: { data: SuperValidated<AddendumInput> } = $props();

	const form = superForm(
		untrack(() => data),
		{ validators: zod4Client(addendumSchema), applyAction: 'never' }
	);
	const { form: formData, enhance, message, submitting } = form;
</script>

<form method="POST" action="?/addendum" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}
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
	<Form.Button variant="outline" disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Tambah addendum'}
	</Form.Button>
</form>
