<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import ItemPicker from '#lib/features/catalog/components/item-picker.svelte';
	import { performProcedureSchema, type PerformProcedureInput } from '../schema.ts';

	type Procedure = { id: number; code: string; name: string };

	type Props = { data: SuperValidated<PerformProcedureInput>; procedures: Procedure[] };

	let { data, procedures }: Props = $props();

	// 'never': form lain di halaman ini tidak boleh menimpa isian yang belum disimpan.
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(performProcedureSchema),
			applyAction: 'never',
			confirm: { title: 'Catat tindakan ini?', label: 'Catat tindakan' }
		}
	);
	const { form: formData, enhance, submitting } = form;

	function selectProcedure(selected: { id: number }) {
		$formData.procedureId = selected.id;
	}
</script>

<form method="POST" action="?/catatTindakan" class="space-y-4" use:enhance>
	<input type="hidden" name="procedureId" value={$formData.procedureId} />

	<div class="grid gap-4 sm:grid-cols-4">
		<Form.Field {form} name="procedureId" class="sm:col-span-3">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Tindakan</Form.Label>
					<ItemPicker
						id={props.id}
						items={procedures}
						value={$formData.procedureId}
						placeholder="Pilih tindakan"
						onSelect={selectProcedure}
					/>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="qty">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Berapa kali</Form.Label>
					<Input {...props} type="number" min="1" bind:value={$formData.qty} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>

	<Form.Field {form} name="note">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Keterangan tindakan</Form.Label>
				<Input
					{...props}
					bind:value={$formData.note}
					placeholder="Contoh: luka 3 cm di lengan kiri"
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>

	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Catat tindakan'}
	</Form.Button>
</form>
