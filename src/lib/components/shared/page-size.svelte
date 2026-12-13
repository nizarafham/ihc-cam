<script lang="ts">
	import { tick } from 'svelte';
	import * as Select from '#lib/components/ui/select/index.js';
	import { LIST_PARAM, listParam, PAGE_SIZES, type Paging } from '#lib/list-query.ts';
	import KeepParams from './keep-params.svelte';

	// Pilihan jumlah baris per halaman.
	let { paging, prefix }: { paging: Paging; prefix?: string } = $props();

	const pageParam = $derived(listParam(LIST_PARAM.PAGE, prefix));
	const pageSizeParam = $derived(listParam(LIST_PARAM.PAGE_SIZE, prefix));

	let form = $state<HTMLFormElement>();
	let pageSize = $derived(String(paging.pageSize));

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
		<Select.Trigger size="sm" aria-label="Baris per halaman">{pageSize}</Select.Trigger>
		<Select.Content>
			{#each PAGE_SIZES as size (size)}
				<Select.Item value={String(size)} label={String(size)} />
			{/each}
		</Select.Content>
	</Select.Root>
</form>
