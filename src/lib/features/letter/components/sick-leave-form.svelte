<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { sickLeaveSchema, type SickLeaveInput } from '../schema.ts';

	type Props = { data: SuperValidated<SickLeaveInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(sickLeaveSchema),
			resetForm: false,
			confirm: { title: 'Buat surat sakit?', label: 'Buat surat' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/suratSakit" class="space-y-4" use:enhance>
	<div class="grid gap-4 sm:grid-cols-2">
		<Form.Field {form} name="restFrom">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Istirahat mulai</Form.Label>
					<Input {...props} type="date" bind:value={$formData.restFrom} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="restUntil">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Istirahat sampai</Form.Label>
					<Input {...props} type="date" bind:value={$formData.restUntil} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>
	<Form.Field {form} name="note">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Keterangan</Form.Label>
				<Textarea {...props} bind:value={$formData.note} />
			{/snippet}
		</Form.Control>
		<Form.Description>Surat ini dibaca perusahaan. Jangan tulis diagnosis.</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="doctorName">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama dokter</Form.Label>
				<Input {...props} bind:value={$formData.doctorName} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Membuat...' : 'Buat surat'}</Form.Button>
</form>
