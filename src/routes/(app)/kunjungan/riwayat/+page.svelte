<script lang="ts">
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import VisitTable from '#lib/features/encounter/components/visit-table.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Riwayat Kunjungan · IHC</title>
</svelte:head>

<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Riwayat Kunjungan">
		<FilterMenu fields={['cari']}>
			<FilterSearch label="NIK atau nama" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada kunjungan" />
	{:else}
		<VisitTable visits={data.visits} total={data.total} paging={data.paging} />
		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
