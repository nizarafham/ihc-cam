<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		ALLERGY_STATUS,
		ALLERGY_STATUS_LABEL,
		type AllergyStatus
	} from '#lib/features/patient/constants.ts';
	import { TRIAGE, TRIAGE_LABEL, type Triage } from '../constants.ts';
	import { assessmentSchema, type AssessmentInput } from '../schema.ts';

	type Props = { data: SuperValidated<AssessmentInput>; isDirty?: boolean };

	let { data, isDirty = $bindable(false) }: Props = $props();

	// 'never': form lain di halaman ini tidak boleh menimpa isian yang belum disimpan.
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(assessmentSchema),
			resetForm: false,
			applyAction: 'never',
			confirm: { title: 'Simpan asesmen?', label: 'Simpan' }
		}
	);
	const { form: formData, enhance, submitting, tainted, isTainted } = form;

	$effect(() => {
		isDirty = isTainted($tainted);
	});

	const TRIAGES = [TRIAGE.GREEN, TRIAGE.YELLOW, TRIAGE.RED];
	const MEASUREMENTS = [
		{ name: 'systolic', label: 'Sistolik (mmHg)', step: 1 },
		{ name: 'diastolic', label: 'Diastolik (mmHg)', step: 1 },
		{ name: 'pulse', label: 'Nadi (x/menit)', step: 1 },
		{ name: 'respiratoryRate', label: 'Napas (x/menit)', step: 1 },
		{ name: 'temperature', label: 'Suhu (°C)', step: 0.1 },
		{ name: 'oxygenSaturation', label: 'SpO2 (%)', step: 1 },
		{ name: 'weightKg', label: 'Berat badan (kg)', step: 0.1 },
		{ name: 'heightCm', label: 'Tinggi badan (cm)', step: 0.1 }
	] as const;
	const NOTES = [
		{ name: 'history', label: 'Riwayat singkat' },
		{ name: 'routineMedication', label: 'Obat rutin' },
		{ name: 'workRisk', label: 'Faktor risiko kerja' }
	] as const;
</script>

<form method="POST" action="?/asesmen" class="space-y-4" use:enhance>
	<div class="grid gap-4 sm:grid-cols-3">
		<Form.Field {form} name="chiefComplaint" class="sm:col-span-2">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Keluhan utama</Form.Label>
					<Textarea {...props} bind:value={$formData.chiefComplaint} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="triage">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Triase</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.triage}
						onValueChange={(value: string) => ($formData.triage = value as Triage)}
					>
						<Select.Trigger {...props} class="w-full">
							{$formData.triage ? TRIAGE_LABEL[$formData.triage] : 'Pilih triase'}
						</Select.Trigger>
						<Select.Content>
							{#each TRIAGES as triage (triage)}
								<Select.Item value={triage} label={TRIAGE_LABEL[triage]} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>

	<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
		{#each MEASUREMENTS as field (field.name)}
			<Form.Field {form} name={field.name}>
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{field.label}</Form.Label>
						<Input {...props} type="number" step={field.step} bind:value={$formData[field.name]} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{/each}
	</div>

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

	<div class="grid gap-4 sm:grid-cols-3">
		{#each NOTES as field (field.name)}
			<Form.Field {form} name={field.name}>
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{field.label}</Form.Label>
						<Textarea {...props} bind:value={$formData[field.name]} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{/each}
	</div>

	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Simpan asesmen'}
	</Form.Button>
</form>
