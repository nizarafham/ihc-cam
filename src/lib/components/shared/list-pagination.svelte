<script lang="ts">
	import { page as pageState } from '$app/state';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Pagination from '#lib/components/ui/pagination/index.js';
	import { LIST_PARAM, listParam, queryHref, type Paging } from '#lib/list-query.ts';
	import { lastPage, pageNumbers } from '#lib/page-numbers.ts';

	let { total, paging, prefix }: { total: number; paging: Paging; prefix?: string } = $props();

	const last = $derived(lastPage(total, paging.pageSize));
	const steps = $derived([
		{ label: 'Halaman sebelumnya', icon: ChevronLeftIcon, target: paging.page - 1 },
		{ label: 'Halaman berikutnya', icon: ChevronRightIcon, target: paging.page + 1 }
	]);

	const pageHref = (target: number) =>
		queryHref(pageState.url.searchParams, {
			[listParam(LIST_PARAM.PAGE, prefix)]: String(target)
		});
</script>

{#snippet step({ label, icon: Icon, target }: (typeof steps)[number])}
	<Pagination.Item>
		<Button
			href={pageHref(target)}
			variant="secondary"
			size="icon-sm"
			disabled={target < 1 || target > last}
			class="aria-disabled:pointer-events-none aria-disabled:opacity-50"
			aria-label={label}
		>
			<Icon />
		</Button>
	</Pagination.Item>
{/snippet}

<!-- Daftar berawalan ada di tengah halaman, jadi posisi gulir dipertahankan saat pindah halaman. -->
<nav
	aria-label="Halaman"
	class="flex justify-end"
	data-sveltekit-noscroll={prefix ? true : undefined}
>
	<Pagination.Content class="flex-wrap">
		{#if steps[0]}{@render step(steps[0])}{/if}
		{#each pageNumbers(paging.page, last) as number, index (number ?? `lewat-${index}`)}
			<Pagination.Item>
				{#if number === null}
					<Pagination.Ellipsis />
				{:else}
					<Button
						href={pageHref(number)}
						variant={number === paging.page ? 'default' : 'secondary'}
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
