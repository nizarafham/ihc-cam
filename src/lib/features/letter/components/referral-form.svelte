<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { referralSchema, type ReferralInput } from '../schema.ts';

	type Props = { data: SuperValidated<ReferralInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(referralSchema),
			resetForm: false,
			confirm: { title: 'Buat surat rujukan?', label: 'Buat surat' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;

	const SECTIONS = [
		{ name: 'reason', label: 'Alasan rujukan' },
		{ name: 'history', label: 'Riwayat' },
		{ name: 'findings', label: 'Hasil pemeriksaan' },
		{ name: 'treatment', label: 'Tindakan dan obat yang sudah diberikan' }
	] as const;
</script>

<form method="POST" action="?/suratRujukan" class="space-y-4" use:enhance>
	<Form.Field {form} name="referredTo">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Tujuan rujukan</Form.Label>
				<Input
					{...props}
					bind:value={$formData.referredTo}
					placeholder="Contoh: IGD RS Contoh, dokter spesialis penyakit dalam"
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	{#each SECTIONS as section (section.name)}
		<Form.Field {form} name={section.name}>
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{section.label}</Form.Label>
					<Textarea {...props} bind:value={$formData[section.name]} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	{/each}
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
