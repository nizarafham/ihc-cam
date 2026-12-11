<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { progressNoteSchema, type ProgressNoteInput } from '../schema.ts';

	let { data }: { data: SuperValidated<ProgressNoteInput> } = $props();

	const form = superForm(
		untrack(() => data),
		{ validators: zod4Client(progressNoteSchema), applyAction: 'never' }
	);
	const { form: formData, enhance, message, submitting } = form;
</script>

<form method="POST" action="?/catatan" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}
	<Form.Field {form} name="text">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Catatan perkembangan</Form.Label>
				<Textarea {...props} bind:value={$formData.text} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button variant="outline" disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Tambah catatan'}
	</Form.Button>
</form>
