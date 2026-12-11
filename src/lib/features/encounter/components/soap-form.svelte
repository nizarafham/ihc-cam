<script lang="ts">
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		DIAGNOSIS_KIND,
		DIAGNOSIS_KIND_LABEL,
		WORK_RELATEDNESS,
		WORK_RELATEDNESS_LABEL,
		type DiagnosisKind,
		type WorkRelatedness
	} from '../constants.ts';
	import { soapSchema, type DiagnosisInput, type SoapInput } from '../schema.ts';
	import Icd10Picker from './icd10-picker.svelte';

	type Props = {
		data: SuperValidated<SoapInput>;
		codes: { code: string; name: string }[];
		isDirty?: boolean;
	};

	let { data, codes, isDirty = $bindable(false) }: Props = $props();

	// Baris diagnosis dikirim sebagai JSON. 'never': form lain di halaman ini tidak boleh
	// menimpa isian yang belum disimpan.
	const form = superForm(
		untrack(() => data),
		{
			dataType: 'json',
			validators: zod4Client(soapSchema),
			resetForm: false,
			applyAction: 'never'
		}
	);
	const { form: formData, errors, enhance, message, submitting, tainted, isTainted } = form;

	$effect(() => {
		isDirty = isTainted($tainted);
	});

	const SECTIONS = [
		{ name: 'subjective', label: 'Subjective', hint: 'Keluhan, riwayat, paparan kerja' },
		{ name: 'objective', label: 'Objective', hint: 'Pemeriksaan fisik, temuan klinis' },
		{ name: 'assessment', label: 'Assessment', hint: 'Penilaian klinis, masalah aktif' },
		{ name: 'plan', label: 'Plan', hint: 'Terapi, edukasi, pembatasan, rujukan' }
	] as const;
	const KINDS = [DIAGNOSIS_KIND.PRIMARY, DIAGNOSIS_KIND.SECONDARY];
	const RELATEDNESS = Object.values(WORK_RELATEDNESS);

	const listedCodes = $derived(new Set(codes.map((option) => option.code)));

	function addDiagnosis(option: { code: string; name: string }) {
		const hasPrimary = $formData.diagnoses.some((row) => row.kind === DIAGNOSIS_KIND.PRIMARY);
		const kind = hasPrimary ? DIAGNOSIS_KIND.SECONDARY : DIAGNOSIS_KIND.PRIMARY;
		$formData.diagnoses = [
			...$formData.diagnoses,
			{ kind, icd10Code: option.code, name: option.name }
		];
	}

	function updateDiagnosis(index: number, patch: Partial<DiagnosisInput>) {
		$formData.diagnoses = $formData.diagnoses.map((row, position) =>
			position === index ? { ...row, ...patch } : row
		);
	}

	function removeDiagnosis(index: number) {
		$formData.diagnoses = $formData.diagnoses.filter((_, position) => position !== index);
	}
</script>

<form method="POST" action="?/soap" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2">
		{#each SECTIONS as section (section.name)}
			<Form.Field {form} name={section.name}>
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>{section.label}</Form.Label>
						<Textarea
							{...props}
							rows={4}
							placeholder={section.hint}
							bind:value={$formData[section.name]}
						/>
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{/each}
	</div>

	<div class="space-y-3">
		<h3 class="text-sm font-medium">Diagnosis (ICD-10)</h3>
		{#if $errors.diagnoses?._errors}
			<p class="text-sm text-destructive">{$errors.diagnoses._errors[0]}</p>
		{/if}
		{#each $formData.diagnoses as row, index (index)}
			{@const rowErrors = $errors.diagnoses?.[index]}
			<div class="flex flex-wrap items-center gap-2 rounded-lg border p-2">
				<Select.Root
					type="single"
					value={row.kind}
					onValueChange={(value: string) =>
						updateDiagnosis(index, { kind: value as DiagnosisKind })}
				>
					<Select.Trigger size="sm" class="w-28" aria-label="Jenis diagnosis {row.icd10Code}">
						{DIAGNOSIS_KIND_LABEL[row.kind]}
					</Select.Trigger>
					<Select.Content>
						{#each KINDS as kind (kind)}
							<Select.Item value={kind} label={DIAGNOSIS_KIND_LABEL[kind]} />
						{/each}
					</Select.Content>
				</Select.Root>
				<span class="font-mono text-sm">{row.icd10Code}</span>
				{#if listedCodes.has(row.icd10Code)}
					<span class="min-w-40 flex-1 text-sm">{row.name}</span>
				{:else}
					<Input
						class="min-w-40 flex-1"
						aria-label="Nama diagnosis {row.icd10Code}"
						placeholder="Nama diagnosis"
						value={row.name}
						oninput={(event: Event) =>
							updateDiagnosis(index, { name: (event.currentTarget as HTMLInputElement).value })}
					/>
				{/if}
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label="Hapus diagnosis {row.icd10Code}"
					onclick={() => removeDiagnosis(index)}
				>
					<Trash2Icon />
				</Button>
				{#if rowErrors?.name || rowErrors?.icd10Code}
					<p class="w-full text-sm text-destructive">
						{rowErrors.name?.[0] ?? rowErrors.icd10Code?.[0]}
					</p>
				{/if}
			</div>
		{/each}
		<Icd10Picker {codes} onSelect={addDiagnosis} />
	</div>

	<div class="space-y-2">
		<Label for="work-relatedness">Kaitan dengan pekerjaan</Label>
		<Select.Root
			type="single"
			value={$formData.workRelatedness}
			onValueChange={(value: string) => ($formData.workRelatedness = value as WorkRelatedness)}
		>
			<Select.Trigger id="work-relatedness" class="w-64">
				{WORK_RELATEDNESS_LABEL[$formData.workRelatedness]}
			</Select.Trigger>
			<Select.Content>
				{#each RELATEDNESS as value (value)}
					<Select.Item {value} label={WORK_RELATEDNESS_LABEL[value]} />
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan SOAP'}</Form.Button>
</form>
