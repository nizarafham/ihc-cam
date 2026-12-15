<script lang="ts">
	import { resolve } from '$app/paths';
	import FileTextIcon from '@lucide/svelte/icons/file-text';
	import HistoryIcon from '@lucide/svelte/icons/history';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { todayInJakarta } from '#lib/dates.ts';
	import DispenseForm from '#lib/features/dispensing/components/dispense-form.svelte';
	import DispensingList from '#lib/features/dispensing/components/dispensing-list.svelte';
	import PerformForm from '#lib/features/procedure/components/perform-form.svelte';
	import ProcedureList from '#lib/features/procedure/components/procedure-list.svelte';
	import AddendumForm from '#lib/features/encounter/components/addendum-form.svelte';
	import AssessmentForm from '#lib/features/encounter/components/assessment-form.svelte';
	import AssessmentView from '#lib/features/encounter/components/assessment-view.svelte';
	import EncounterActions from '#lib/features/encounter/components/encounter-actions.svelte';
	import EncounterStatusBadge from '#lib/features/encounter/components/encounter-status-badge.svelte';
	import EncounterTimeline from '#lib/features/encounter/components/encounter-timeline.svelte';
	import McuPanel from '#lib/features/encounter/components/mcu-panel.svelte';
	import NoteForm from '#lib/features/encounter/components/note-form.svelte';
	import NoteList from '#lib/features/encounter/components/note-list.svelte';
	import SoapForm from '#lib/features/encounter/components/soap-form.svelte';
	import SoapView from '#lib/features/encounter/components/soap-view.svelte';
	import TriageBadge from '#lib/features/encounter/components/triage-badge.svelte';
	import {
		FOLLOW_UP_STATUS_LABEL,
		OUTCOME_LABEL,
		type FollowUpStatus,
		type Outcome,
		type Triage
	} from '#lib/features/encounter/constants.ts';
	import LetterList from '#lib/features/letter/components/letter-list.svelte';
	import ReferralForm from '#lib/features/letter/components/referral-form.svelte';
	import SickLeaveForm from '#lib/features/letter/components/sick-leave-form.svelte';
	import { ageInYears } from '#lib/features/patient/age.ts';
	import { allergyWarning } from '#lib/features/patient/allergy.ts';
	import AllergyNotice from '#lib/features/patient/components/allergy-notice.svelte';
	import { SEX_LABEL, type Sex } from '#lib/features/patient/constants.ts';
	import { formatCalendarDate, formatDateTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let isAssessmentDirty = $state(false);
	let isSoapDirty = $state(false);

	const encounter = $derived(data.encounter);
	const permissions = $derived(data.permissions);
	const forms = $derived(data.forms);
	const hasUnsaved = $derived(
		(forms.assessment !== null && isAssessmentDirty) || (forms.soap !== null && isSoapDirty)
	);
	const identity = $derived(
		[
			encounter.employeeNumber ? `NIK ${encounter.employeeNumber}` : 'Tanpa NIK',
			`${ageInYears(encounter.birthDate, todayInJakarta())} tahun`,
			SEX_LABEL[encounter.sex as Sex],
			encounter.department,
			encounter.jobTitle,
			encounter.workLocation,
			encounter.clinicName
		].filter(Boolean)
	);
</script>

<svelte:head>
	<title>Kunjungan {encounter.number} · IHC</title>
</svelte:head>

<!-- Pindah antar-kunjungan memakai halaman yang sama. Tanpa key, isian pasien sebelumnya ikut terbawa. -->
{#key encounter.id}
	<div class="space-y-6" data-sveltekit-preload-data="false">
		<div class="space-y-3">
			<PageHeader
				title={encounter.patientName}
				subtitle={identity.join(' · ')}
				back={{ href: resolve('/(app)/kunjungan'), label: 'Kunjungan' }}
			>
				{#snippet badges()}
					<EncounterStatusBadge status={encounter.status} />
					{#if data.assessment}<TriageBadge triage={data.assessment.triage as Triage} />{/if}
					{#if encounter.isWorkAccident}<StatusBadge tone="danger">
							Kecelakaan kerja
						</StatusBadge>{/if}
				{/snippet}
				{#if data.controlOf}
					<ViewButton
						href={resolve('/(app)/kunjungan/[nomor]', { nomor: data.controlOf.encounterNumber })}
						label="Lihat kunjungan asal"
					/>
				{/if}
				<Button
					href={resolve('/(app)/kunjungan/pasien/[id]', { id: String(encounter.patientId) })}
					variant="secondary"
					size="sm"
				>
					<HistoryIcon />
					Biodata dan riwayat pasien
				</Button>
			</PageHeader>
			<p class="text-sm text-muted-foreground">
				Kunjungan {encounter.number}, datang {formatDateTime(encounter.checkedInAt)}, diterima
				{encounter.starterName}{encounter.doctorName ? `, diperiksa ${encounter.doctorName}` : ''}
			</p>
			{#if data.allergy}<AllergyNotice allergy={data.allergy} />{/if}
			<EncounterActions
				status={encounter.status}
				isWorkAccident={encounter.isWorkAccident}
				{permissions}
				finishForm={forms.finish}
				{hasUnsaved}
			/>
		</div>

		{#if encounter.endedAt}
			<Alert.Root>
				<Alert.Title>
					{encounter.outcome ? OUTCOME_LABEL[encounter.outcome as Outcome] : 'Dibatalkan'},
					{formatDateTime(encounter.endedAt)} oleh {encounter.enderName}
				</Alert.Title>
				<Alert.Description>
					<p class="whitespace-pre-line">{encounter.closingNote}</p>
					{#if data.followUp}
						<p>
							Jadwal kontrol {formatCalendarDate(data.followUp.dueOn)}
							({FOLLOW_UP_STATUS_LABEL[data.followUp.status as FollowUpStatus].toLowerCase()})
						</p>
					{/if}
				</Alert.Description>
			</Alert.Root>
		{/if}

		<div class="grid items-start gap-6 lg:grid-cols-3">
			<div class="space-y-6 lg:col-span-2">
				<Card.Root>
					<Card.Header><Card.Title>Asesmen</Card.Title></Card.Header>
					<Card.Content>
						{#if forms.assessment}
							<AssessmentForm data={forms.assessment} bind:isDirty={isAssessmentDirty} />
						{:else if data.assessment}
							<AssessmentView assessment={data.assessment} />
						{:else}
							<p class="text-sm text-muted-foreground">Belum diisi.</p>
						{/if}
					</Card.Content>
				</Card.Root>

				{#if forms.soap || data.soap}
					<Card.Root>
						<Card.Header><Card.Title>Pemeriksaan dokter (SOAP)</Card.Title></Card.Header>
						<Card.Content>
							{#if forms.soap}
								<SoapForm data={forms.soap} codes={data.icd10Codes} bind:isDirty={isSoapDirty} />
							{:else if data.soap}
								<SoapView soap={data.soap} diagnoses={data.diagnoses} />
							{/if}
						</Card.Content>
					</Card.Root>
				{/if}

				<Card.Root>
					<Card.Header><Card.Title>Obat dan BHP</Card.Title></Card.Header>
					<Card.Content class="space-y-4">
						<DispensingList dispensings={data.dispensings} canCancel={permissions.canCare} />
						{#if forms.dispense}
							{#if data.items.length > 0}
								<DispenseForm
									data={forms.dispense}
									items={data.items}
									warning={data.allergy && allergyWarning(data.allergy)}
								/>
							{:else}
								<p class="text-sm text-muted-foreground">Stok IHC kosong.</p>
							{/if}
						{/if}
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header><Card.Title>Tindakan</Card.Title></Card.Header>
					<Card.Content class="space-y-4">
						<ProcedureList procedures={data.procedures} canCancel={permissions.canCare} />
						{#if forms.procedure}
							{#if data.procedureOptions.length > 0}
								<PerformForm data={forms.procedure} procedures={data.procedureOptions} />
							{:else}
								<p class="text-sm text-muted-foreground">Belum ada tindakan aktif.</p>
							{/if}
						{/if}
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header><Card.Title>Catatan</Card.Title></Card.Header>
					<Card.Content class="space-y-4">
						<NoteList notes={data.notes} />
						{#if forms.note}<NoteForm data={forms.note} />{/if}
						{#if forms.addendum}<AddendumForm data={forms.addendum} />{/if}
					</Card.Content>
				</Card.Root>

				{#if permissions.canIssueLetter || data.letters.length > 0}
					<Card.Root>
						<Card.Header><Card.Title>Surat</Card.Title></Card.Header>
						<Card.Content class="space-y-4">
							<LetterList
								encounterNumber={encounter.number}
								letters={data.letters}
								canVoid={permissions.canIssueLetter}
							/>
							<div class="flex flex-wrap gap-2">
								{#if forms.sickLeave}
									{@const form = forms.sickLeave}
									<FormDialog
										label="Buat surat sakit"
										icon={FileTextIcon}
										title="Buat surat keterangan sakit"
										description="Surat tidak memuat diagnosis, karena dibaca perusahaan."
										tone="info"
									>
										{#snippet children(close)}
											<SickLeaveForm data={form} onDone={close} />
										{/snippet}
									</FormDialog>
								{/if}
								{#if forms.referral}
									{@const form = forms.referral}
									<FormDialog
										label="Buat surat rujukan"
										icon={FileTextIcon}
										title="Buat surat rujukan"
										description="Surat memuat diagnosis yang sudah disimpan di SOAP."
										tone="info"
									>
										{#snippet children(close)}
											<ReferralForm data={form} onDone={close} />
										{/snippet}
									</FormDialog>
								{/if}
							</div>
						</Card.Content>
					</Card.Root>
				{/if}
			</div>

			<div class="space-y-6">
				<Card.Root>
					<Card.Header><Card.Title>Ringkasan MCU</Card.Title></Card.Header>
					<Card.Content>
						<McuPanel
							history={data.mcuHistory}
							changes={data.fitnessChanges}
							form={forms.fitness}
						/>
					</Card.Content>
				</Card.Root>
				<Card.Root>
					<Card.Header><Card.Title>Perjalanan kunjungan</Card.Title></Card.Header>
					<Card.Content>
						<EncounterTimeline events={data.events} durations={data.durations} />
					</Card.Content>
				</Card.Root>
			</div>
		</div>
	</div>
{/key}
