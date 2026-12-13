<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { procedureSchema, type ProcedureInput } from '../schema.ts';

	// Tanpa `procedureId` berarti tindakan baru.
	type Props = { data: SuperValidated<ProcedureInput>; procedureId?: number; onDone: () => void };

	let { data, procedureId, onDone }: Props = $props();

	const isNew = $derived(procedureId === undefined);
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(procedureSchema),
			confirm: () =>
				isNew
					? { title: 'Tambah tindakan ini?', label: 'Tambah' }
					: { title: 'Simpan perubahan tindakan?', label: 'Simpan' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action={isNew ? '?/tambah' : '?/ubah'} class="space-y-4" use:enhance>
	{#if !isNew}<input type="hidden" name="procedureId" value={procedureId} />{/if}
	<Form.Field {form} name="code">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Kode</Form.Label>
				<Input {...props} bind:value={$formData.code} placeholder="Contoh: TND-001" />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="name">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama tindakan</Form.Label>
				<Input {...props} bind:value={$formData.name} placeholder="Contoh: Jahit luka" />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
