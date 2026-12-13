<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { clinicSchema, type ClinicInput } from '../schema.ts';

	type Props = { data: SuperValidated<ClinicInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(clinicSchema),
			confirm: { title: 'Tambah klinik ini?', label: 'Tambah' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/tambah" class="space-y-4" use:enhance>
	<Form.Field {form} name="companyId">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>ID perusahaan (medicalcitra)</Form.Label>
				<Input {...props} bind:value={$formData.companyId} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="companyName">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama perusahaan</Form.Label>
				<Input {...props} bind:value={$formData.companyName} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="code">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Kode perusahaan</Form.Label>
				<Input {...props} bind:value={$formData.code} class="uppercase" />
			{/snippet}
		</Form.Control>
		<Form.Description>
			Dipakai di nomor dokumen, misalnya KJ-KODE-20261213-0001. Tidak bisa diubah.
		</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="name">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama klinik</Form.Label>
				<Input {...props} bind:value={$formData.name} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
