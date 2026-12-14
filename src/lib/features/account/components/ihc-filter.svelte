<script lang="ts">
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import { IHC_PARAM } from '#lib/list-query.ts';

	// Pilihan IHC di FilterMenu, hanya untuk user yang melihat lebih dari satu IHC.
	let { companies }: { companies: { companyId: string; name: string }[] } = $props();

	const options = $derived(
		companies.map((company) => ({ value: company.companyId, label: company.name }))
	);
</script>

{#if companies.length > 1}
	<FilterSelect name={IHC_PARAM} label="IHC" {options} allLabel="Semua IHC" />
{/if}
