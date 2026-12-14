<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import IhcFilter from '#lib/features/account/components/ihc-filter.svelte';
	import EncounterStatusBadge from '#lib/features/encounter/components/encounter-status-badge.svelte';
	import TriageBadge from '#lib/features/encounter/components/triage-badge.svelte';
	import {
		ACTIVE_STATUSES,
		ENCOUNTER_STATUS_LABEL,
		TRIAGE_FILTER_NONE,
		TRIAGE_LABEL,
		type EncounterStatus,
		type Triage
	} from '#lib/features/encounter/constants.ts';
	import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
	import { formatDateTime, formatDuration } from '#lib/format.ts';
	import { IHC_PARAM, SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const REFRESH_MS = 30_000;
	const canStart = $derived(CLINICAL_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);
	const triageOptions = [
		...Object.entries(TRIAGE_LABEL).map(([value, label]) => ({ value, label })),
		{ value: TRIAGE_FILTER_NONE, label: 'Belum ditriase' }
	];
	const statusOptions = ACTIVE_STATUSES.map((status) => ({
		value: status,
		label: ENCOUNTER_STATUS_LABEL[status]
	}));

	$effect(() => {
		const timer = setInterval(() => void invalidate('app:antrean'), REFRESH_MS);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>Kunjungan · IHC</title>
</svelte:head>

<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Kunjungan">
		{#if canStart}
			<Button href={resolve('/(app)/kunjungan/baru')}>
				<PlusIcon />
				Kunjungan Baru
			</Button>
		{/if}
		<ExportButtons report={REPORT.VISIT_QUEUE} total={data.total} />
		<FilterMenu fields={['triase', 'status', IHC_PARAM]}>
			<FilterSelect name="triase" label="Triase" options={triageOptions} allLabel="Semua triase" />
			<FilterSelect name="status" label="Status" options={statusOptions} allLabel="Semua status" />
			<IhcFilter companies={data.companies} />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Tidak ada pasien" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Triase</Table.Head>
					<Table.Head>Pasien</Table.Head>
					<Table.Head>IHC</Table.Head>
					<Table.Head>Status</Table.Head>
					<DateHead label="Datang" {sort} />
					<Table.Head>Lama di IHC</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.encounters as encounter, index (encounter.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							{#if encounter.triage}
								<TriageBadge triage={encounter.triage as Triage} />
							{:else}
								<span class="text-sm text-muted-foreground">Belum</span>
							{/if}
						</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{encounter.patientName}</p>
							<p class="text-xs text-muted-foreground">
								{encounter.employeeNumber ?? 'Tanpa NIK'}{encounter.department
									? ` · ${encounter.department}`
									: ''}
							</p>
							{#if encounter.isWorkAccident}
								<StatusBadge tone="danger">Kecelakaan kerja</StatusBadge>
							{/if}
						</Table.Cell>
						<Table.Cell>{encounter.clinicName}</Table.Cell>
						<Table.Cell>
							<EncounterStatusBadge status={encounter.status as EncounterStatus} />
							{#if encounter.doctorName}
								<p class="text-xs text-muted-foreground">{encounter.doctorName}</p>
							{/if}
						</Table.Cell>
						<Table.Cell>{formatDateTime(encounter.checkedInAt)}</Table.Cell>
						<Table.Cell>
							{formatDuration(data.now.getTime() - encounter.checkedInAt.getTime())}
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={resolve('/(app)/kunjungan/[nomor]', { nomor: encounter.number })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
