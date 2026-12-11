<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { progressNoteSchema, type ProgressNoteInput } from '../schema.ts';

	let { data }: { data: SuperValidated<ProgressNoteInput> } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(progressNoteSchema),
			applyAction: 'never',
			confirm: { title: 'Tambah catatan?', label: 'Tambah catatan' }
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/catatan" class="space-y-4" use:enhance>
	<Form.Field {form} name="text">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Catatan perkembangan</Form.Label>
				<Textarea {...props} bind:value={$formData.text} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Tambah catatan'}
	</Form.Button>
</form>
