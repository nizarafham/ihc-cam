<script lang="ts">
	import { page as pageState } from '$app/state';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { tick } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Pagination from '#lib/components/ui/pagination/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { LIST_PARAM, PAGE_SIZES, queryHref, type Paging } from '#lib/list-query.ts';
	import { lastPage, pageNumbers } from '#lib/page-numbers.ts';
	import KeepParams from './keep-params.svelte';

	let { total, paging }: { total: number; paging: Paging } = $props();

	let form = $state<HTMLFormElement>();
	let pageSize = $derived(String(paging.pageSize));

	const last = $derived(lastPage(total, paging.pageSize));
	const steps = $derived([
		{ label: 'Halaman sebelumnya', icon: ChevronLeftIcon, target: paging.page - 1 },
		{ label: 'Halaman berikutnya', icon: ChevronRightIcon, target: paging.page + 1 }
	]);

	const pageHref = (target: number) =>
		queryHref(pageState.url.searchParams, { [LIST_PARAM.PAGE]: String(target) });

	async function changePageSize(value: string) {
		pageSize = value;
		await tick();
		form?.requestSubmit();
	}
</script>

{#snippet step({ label, icon: Icon, target }: (typeof steps)[number])}
	<Pagination.Item>
		<Button
			href={pageHref(target)}
			variant="ghost"
			size="icon-sm"
			disabled={target < 1 || target > last}
			class="aria-disabled:pointer-events-none aria-disabled:opacity-50"
			aria-label={label}
		>
			<Icon />
		</Button>
	</Pagination.Item>
{/snippet}

<div class="flex flex-wrap items-center justify-center gap-4">
	<nav aria-label="Halaman">
		<Pagination.Content>
			{#if steps[0]}{@render step(steps[0])}{/if}
			{#each pageNumbers(paging.page, last) as number, index (number ?? `lewat-${index}`)}
				<Pagination.Item>
					{#if number === null}
						<Pagination.Ellipsis />
					{:else}
						<Button
							href={pageHref(number)}
							variant={number === paging.page ? 'outline' : 'ghost'}
							size="icon-sm"
							aria-current={number === paging.page ? 'page' : undefined}
						>
							{number}
						</Button>
					{/if}
				</Pagination.Item>
			{/each}
			{#if steps[1]}{@render step(steps[1])}{/if}
		</Pagination.Content>
	</nav>

	<form
		bind:this={form}
		method="GET"
		class="flex items-center gap-2"
		data-sveltekit-noscroll
		data-sveltekit-keepfocus
	>
		<KeepParams except={[LIST_PARAM.PAGE, LIST_PARAM.PAGE_SIZE]} />
		<input type="hidden" name={LIST_PARAM.PAGE_SIZE} value={pageSize} />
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
</div>
