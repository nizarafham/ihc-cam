<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRightLeftIcon from '@lucide/svelte/icons/arrow-right-left';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import VisitPatientList from '#lib/features/encounter/components/visit-patient-list.svelte';
	import VisitPatientSearch from '#lib/features/encounter/components/visit-patient-search.svelte';
	import type { VisitPatient } from '#lib/features/encounter/visit-patient.ts';
	import PatientFields from '#lib/features/patient/components/patient-fields.svelte';
	import { SEX_LABEL, type Sex } from '#lib/features/patient/constants.ts';
	import { patientSchema } from '#lib/features/patient/schema.ts';
	import { formatCalendarDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	const TRANSFER_ACTION = '?/pindah';

	const form = actionForm(
		untrack(() => data.form),
		{
			validators: zod4Client(patientSchema),
			resetForm: false,
			confirm: (_, submitter) =>
				submitter?.getAttribute('formaction') === TRANSFER_ACTION
					? {
							title: 'Pindahkan pasien ke perusahaan ini dan mulai kunjungan?',
							description:
								'NIK dan bagian diganti dengan isian form. Riwayat kunjungan di perusahaan sebelumnya ikut terbaca oleh klinik ini.',
							label: 'Pindahkan dan mulai'
						}
					: { title: 'Daftarkan pasien dan mulai kunjungan?', label: 'Simpan dan mulai' },
			redirectText: 'Kunjungan dimulai.'
		}
	);
	const { form: formData, enhance, submitting } = form;

	// Tipe ActionData kehilangan field ini karena digabung dengan kegagalan form biasa.
	type Duplicates = {
		text: string;
		patients: VisitPatient[];
		canConfirm: boolean;
		others: { id: number; name: string; birthDate: string; sex: string; companyName: string }[];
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

	<!-- Dropdown pencarian boleh keluar dari batas kartu. -->
	<Card.Root class="overflow-visible">
		<Card.Header>
			<Card.Title>Cari pasien</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4">
			<VisitPatientSearch />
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
				{#if duplicates && duplicates.others.length > 0}
					<ul class="divide-y rounded-lg border text-sm">
						{#each duplicates.others as other (other.id)}
							<li class="flex flex-wrap items-center justify-between gap-2 p-3">
								<div>
									<p class="font-medium">{other.name}</p>
									<p class="text-xs text-muted-foreground">
										lahir {formatCalendarDate(other.birthDate)} · {SEX_LABEL[other.sex as Sex]} · terdaftar
										di {other.companyName}
									</p>
								</div>
								<Button
									type="submit"
									size="sm"
									formaction={TRANSFER_ACTION}
									name="transferPatientId"
									value={String(other.id)}
									disabled={$submitting}
								>
									<ArrowRightLeftIcon />
									Pindahkan dan mulai
								</Button>
							</li>
						{/each}
					</ul>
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
