<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { ALLERGY_STATUS, ALLERGY_STATUS_LABEL, type AllergyStatus } from '../constants.ts';
	import { allergySchema, type AllergyInput } from '../schema.ts';

	let { data }: { data: SuperValidated<AllergyInput> } = $props();

	// 'never': form biodata di halaman yang sama tidak boleh menimpa isian yang belum disimpan.
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(allergySchema),
			resetForm: false,
			applyAction: 'never',
			confirm: { title: 'Simpan alergi pasien?', label: 'Simpan' }
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/alergi" class="space-y-4" use:enhance>
	<div class="grid gap-4 sm:grid-cols-3">
		<Form.Field {form} name="allergyStatus">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Alergi</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.allergyStatus}
						onValueChange={(value: string) => ($formData.allergyStatus = value as AllergyStatus)}
					>
						<Select.Trigger {...props} class="w-full">
							{ALLERGY_STATUS_LABEL[$formData.allergyStatus]}
						</Select.Trigger>
						<Select.Content>
							{#each Object.values(ALLERGY_STATUS) as status (status)}
								<Select.Item value={status} label={ALLERGY_STATUS_LABEL[status]} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		{#if $formData.allergyStatus === ALLERGY_STATUS.KNOWN}
			<Form.Field {form} name="allergies" class="sm:col-span-2">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Penyebab alergi</Form.Label>
						<Input
							{...props}
							bind:value={$formData.allergies}
							placeholder="Contoh: amoxicillin, udang"
						/>
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{/if}
	</div>
	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Simpan alergi'}
	</Form.Button>
</form>
