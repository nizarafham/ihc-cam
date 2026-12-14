<script lang="ts">
	import { tick } from 'svelte';
	import * as Select from '#lib/components/ui/select/index.js';
	import {
		ALL_ROWS,
		LIST_PARAM,
		listParam,
		PAGE_SIZE_ALL,
		PAGE_SIZES,
		type Paging
	} from '#lib/list-query.ts';
	import KeepParams from './keep-params.svelte';

	// Pilihan jumlah baris per halaman, termasuk "Semua" kecuali `allowAll` false (lihat readListQuery).
	let {
		paging,
		prefix,
		allowAll = true
	}: { paging: Paging; prefix?: string; allowAll?: boolean } = $props();

	const pageParam = $derived(listParam(LIST_PARAM.PAGE, prefix));
	const pageSizeParam = $derived(listParam(LIST_PARAM.PAGE_SIZE, prefix));

	let form = $state<HTMLFormElement>();
	let pageSize = $derived(paging.pageSize === ALL_ROWS ? PAGE_SIZE_ALL : String(paging.pageSize));
	const pageSizeLabel = $derived(pageSize === PAGE_SIZE_ALL ? 'Semua' : pageSize);

	async function changePageSize(value: string) {
		pageSize = value;
		await tick();
		form?.requestSubmit();
	}
</script>

<form
	bind:this={form}
	method="GET"
	class="flex items-center gap-2"
	data-sveltekit-noscroll
	data-sveltekit-keepfocus
>
	<KeepParams except={[pageParam, pageSizeParam]} />
	<input type="hidden" name={pageSizeParam} value={pageSize} />
	<span class="text-sm text-muted-foreground">Tampilkan</span>
	<Select.Root type="single" value={pageSize} onValueChange={changePageSize}>
		<Select.Trigger size="sm" aria-label="Baris per halaman">{pageSizeLabel}</Select.Trigger>
		<Select.Content>
			{#each PAGE_SIZES as size (size)}
				<Select.Item value={String(size)} label={String(size)} />
			{/each}
			{#if allowAll}<Select.Item value={PAGE_SIZE_ALL} label="Semua" />{/if}
		</Select.Content>
	</Select.Root>
</form>
