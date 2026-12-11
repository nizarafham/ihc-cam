<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { unitSchema, type UnitInput } from '../schema.ts';

	type Props = { data: SuperValidated<UnitInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(unitSchema),
			confirm: { title: 'Tambah satuan ini?', label: 'Tambah' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/tambah" class="space-y-4" use:enhance>
	<Form.Field {form} name="name">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama satuan</Form.Label>
				<Input {...props} bind:value={$formData.name} placeholder="Contoh: tablet" />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
