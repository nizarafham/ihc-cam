<script lang="ts">
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import IhcFilter from '#lib/features/account/components/ihc-filter.svelte';
	import VisitTable from '#lib/features/encounter/components/visit-table.svelte';
	import {
		ENCOUNTER_STATUS_LABEL,
		ENDED_STATUSES,
		OUTCOME_LABEL
	} from '#lib/features/encounter/constants.ts';
	import { IHC_PARAM } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const statusOptions = ENDED_STATUSES.map((status) => ({
		value: status,
		label: ENCOUNTER_STATUS_LABEL[status]
	}));
	const outcomeOptions = Object.entries(OUTCOME_LABEL).map(([value, label]) => ({ value, label }));
</script>

<svelte:head>
	<title>Riwayat Kunjungan · IHC</title>
</svelte:head>

<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Riwayat Kunjungan">
		<ExportButtons report={REPORT.VISIT_HISTORY} total={data.total} />
		<FilterMenu fields={['cari', 'status', 'hasil', IHC_PARAM]}>
			<FilterSearch label="NIK atau nama" />
			<FilterSelect name="status" label="Status" options={statusOptions} allLabel="Semua status" />
			<FilterSelect name="hasil" label="Hasil" options={outcomeOptions} allLabel="Semua hasil" />
			<IhcFilter companies={data.companies} />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada kunjungan" />
	{:else}
		<VisitTable visits={data.visits} total={data.total} paging={data.paging} />
	{/if}
</div>
