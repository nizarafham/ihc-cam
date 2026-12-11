<script lang="ts">
	import { resolve } from '$app/paths';
	import SearchIcon from '@lucide/svelte/icons/search';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import VisitPatientList from '#lib/features/encounter/components/visit-patient-list.svelte';
	import PatientFields from '#lib/features/patient/components/patient-fields.svelte';
	import { patientSchema } from '#lib/features/patient/schema.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	const form = actionForm(
		untrack(() => data.form),
		{
			validators: zod4Client(patientSchema),
			resetForm: false,
			confirm: { title: 'Daftarkan pasien dan mulai kunjungan?', label: 'Simpan dan mulai' },
			redirectText: 'Kunjungan dimulai.'
		}
	);
	const { form: formData, enhance, submitting } = form;

	// Tipe ActionData kehilangan field ini karena digabung dengan kegagalan form biasa.
	type Duplicates = {
		text: string;
		patients: Omit<PageProps['data']['patients'][number], 'followUp'>[];
		canConfirm: boolean;
	};
	const duplicates = $derived(
		actionData && 'duplicates' in actionData ? (actionData.duplicates as Duplicates) : undefined
	);
	const clinicLabel = $derived(
		data.companies.find((company) => company.companyId === $formData.companyId)?.name ??
			'Pilih klinik'
	);
</script>

<svelte:head>
	<title>Kunjungan Baru · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6" data-sveltekit-preload-data="false">
	<PageHeader
		title="Kunjungan Baru"
		back={{ href: resolve('/(app)/kunjungan'), label: 'Kunjungan' }}
	/>

	<Card.Root>
		<Card.Header>
			<Card.Title>Cari pasien</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<form method="GET" class="flex flex-wrap items-end gap-2">
				<div class="min-w-48 flex-1 space-y-2">
					<Label for="cari">NIK atau nama</Label>
					<Input id="cari" name="cari" type="search" value={data.search} />
				</div>
				<Button type="submit" variant="secondary">
					<SearchIcon />
					Cari
				</Button>
			</form>
			{#if data.patients.length > 0}
				<VisitPatientList patients={data.patients} />
			{:else if data.search}
				<p class="text-sm text-muted-foreground">
					Tidak ada pasien yang cocok dengan “{data.search}”. Isi biodata di bawah.
				</p>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Pasien baru</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/daftar" class="space-y-4" use:enhance>
				{#if data.companies.length === 1}
					<input type="hidden" name="companyId" value={$formData.companyId} />
				{:else}
					<Form.Field {form} name="companyId">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Klinik</Form.Label>
								<Select.Root
									type="single"
									name={props.name}
									value={$formData.companyId}
									onValueChange={(value: string) => ($formData.companyId = value)}
								>
									<Select.Trigger {...props} class="w-full">{clinicLabel}</Select.Trigger>
									<Select.Content>
										{#each data.companies as company (company.companyId)}
											<Select.Item value={company.companyId} label={company.name} />
										{/each}
									</Select.Content>
								</Select.Root>
							{/snippet}
						</Form.Control>
						<Form.FieldErrors />
					</Form.Field>
				{/if}

				<PatientFields {form} />

				{#if duplicates}
					<Alert.Root variant="destructive">
						<Alert.Description>{duplicates.text}</Alert.Description>
					</Alert.Root>
				{/if}
				{#if duplicates?.canConfirm}
					<Form.Field {form} name="confirmDuplicate">
						<Form.Control>
							{#snippet children({ props })}
								<div class="flex items-center gap-2">
									<Checkbox {...props} bind:checked={$formData.confirmDuplicate} />
									<Form.Label>Ini orang yang berbeda, tetap daftarkan</Form.Label>
								</div>
							{/snippet}
						</Form.Control>
						<Form.FieldErrors />
					</Form.Field>
				{/if}

				<Form.Button disabled={$submitting}>
					{$submitting ? 'Menyimpan...' : 'Simpan dan mulai'}
				</Form.Button>
			</form>

			{#if duplicates && duplicates.patients.length > 0}
				<div class="mt-4 space-y-2">
					<p class="text-sm font-medium">Pasien yang sudah terdaftar</p>
					<VisitPatientList patients={duplicates.patients} />
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
