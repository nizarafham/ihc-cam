<script lang="ts">
	import { resolve } from '$app/paths';
	import PlayIcon from '@lucide/svelte/icons/play';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import VisitTable from '#lib/features/encounter/components/visit-table.svelte';
	import AllergyForm from '#lib/features/patient/components/allergy-form.svelte';
	import AllergyNotice from '#lib/features/patient/components/allergy-notice.svelte';
	import PatientFields from '#lib/features/patient/components/patient-fields.svelte';
	import { CLINICAL_ROLES, SEX_LABEL, type Sex } from '#lib/features/patient/constants.ts';
	import { patientSchema } from '#lib/features/patient/schema.ts';
	import { formatCalendarDate, formatDateTime } from '#lib/format.ts';
	import { REPORT } from '#lib/report.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const form = actionForm(
		untrack(() => data.form),
		{
			validators: zod4Client(patientSchema),
			resetForm: false,
			confirm: { title: 'Simpan perubahan biodata?', label: 'Simpan' }
		}
	);
	const { form: formData, enhance, submitting } = form;

	const patient = $derived(data.patient);
	const canEdit = $derived(CLINICAL_ROLES.some((role) => data.roles.includes(role)));
	const biodata = $derived([
		{ label: 'NIK karyawan', value: patient.employeeNumber },
		{ label: 'Tanggal lahir', value: formatCalendarDate(patient.birthDate) },
		{ label: 'Jenis kelamin', value: SEX_LABEL[patient.sex as Sex] },
		{ label: 'Bagian', value: patient.department },
		{ label: 'Jabatan', value: patient.jobTitle },
		{ label: 'Ruangan kerja', value: patient.workLocation },
		{ label: 'Nomor HP', value: patient.phone },
		{ label: 'Email', value: patient.email },
		{ label: 'Alamat', value: patient.address }
	]);
</script>

<svelte:head>
	<title>Pasien #{patient.id} · IHC</title>
</svelte:head>

<div class="space-y-6" data-sveltekit-preload-data="false">
	<PageHeader
		title={patient.name}
		subtitle={patient.clinicName}
		back={{ href: resolve('/(app)/kunjungan'), label: 'Kunjungan' }}
	>
		{#if canEdit}
			<ActionButton
				action="{resolve('/(app)/kunjungan/baru')}?/mulai"
				confirm={{ title: `Mulai kunjungan ${patient.name}?`, label: 'Mulai' }}
				redirectText="Kunjungan dimulai."
				fields={{ patientId: patient.id }}
			>
				<PlayIcon />
				Mulai Kunjungan
			</ActionButton>
		{/if}
	</PageHeader>

	<Card.Root class="mx-auto max-w-3xl">
		<Card.Header><Card.Title>Alergi</Card.Title></Card.Header>
		<Card.Content class="space-y-4">
			<AllergyNotice allergy={patient} />
			{#if canEdit}<AllergyForm data={data.allergyForm} />{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root class="mx-auto max-w-3xl">
		<Card.Header><Card.Title>Biodata</Card.Title></Card.Header>
		<Card.Content>
			{#if canEdit}
				<form method="POST" action="?/simpan" class="space-y-4" use:enhance>
					<input type="hidden" name="companyId" value={$formData.companyId} />
					<PatientFields {form} />
					<Form.Button disabled={$submitting}>
						{$submitting ? 'Menyimpan...' : 'Simpan biodata'}
					</Form.Button>
				</form>
			{:else}
				<dl class="grid gap-4 text-sm sm:grid-cols-2">
					{#each biodata as row (row.label)}
						<div>
							<dt class="text-muted-foreground">{row.label}</dt>
							<dd>{row.value ?? '-'}</dd>
						</div>
					{/each}
				</dl>
			{/if}
		</Card.Content>
	</Card.Root>

	{#if data.transfers.length > 0}
		<Card.Root class="mx-auto max-w-3xl">
			<Card.Header><Card.Title>Riwayat pindah perusahaan</Card.Title></Card.Header>
			<Card.Content>
				<ul class="space-y-2 text-sm">
					{#each data.transfers as transfer (transfer.id)}
						<li>
							<p>{transfer.fromCompanyName} → {transfer.toCompanyName}</p>
							<p class="text-xs text-muted-foreground">
								{transfer.transferrerName}, {formatDateTime(transfer.transferredAt)}
							</p>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
	{/if}

	<div class="space-y-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-lg font-semibold">Kunjungan</h2>
			<div class="flex gap-2">
				<ExportButtons
					report={REPORT.PATIENT_VISITS}
					total={data.history.total}
					ownerId={patient.id}
				/>
			</div>
		</div>
		{#if data.history.total === 0}
			<EmptyState title="Belum ada kunjungan" />
		{:else}
			<VisitTable visits={data.history.visits} total={data.history.total} paging={data.paging} />
		{/if}
	</div>
</div>
