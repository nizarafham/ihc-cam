<script lang="ts">
	import { page } from '$app/state';
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { LIST_PARAM, listParam, queryHref, SORT_DIRECTION, type Sort } from '#lib/list-query.ts';

	// Kepala kolom yang mengurutkan tabel. Tanpa `onSort`, urutannya lewat URL.
	type Props = {
		label: string;
		by: string;
		sort: Sort;
		onSort?: (sort: Sort) => void;
		prefix?: string;
	};

	let { label, by, sort, onSort, prefix }: Props = $props();

	const isActive = $derived(sort.by === by);
	const isDescending = $derived(isActive && sort.direction === SORT_DIRECTION.DESC);
	const next = $derived<Sort>({
		by,
		direction: isActive && !isDescending ? SORT_DIRECTION.DESC : SORT_DIRECTION.ASC
	});
	const href = $derived(
		queryHref(page.url.searchParams, {
			[listParam(LIST_PARAM.SORT, prefix)]: next.by,
			[listParam(LIST_PARAM.DIRECTION, prefix)]: next.direction,
			[listParam(LIST_PARAM.PAGE, prefix)]: null
		})
	);
	const ariaSort = $derived(isDescending ? 'descending' : 'ascending');
	const hint = $derived(next.direction === SORT_DIRECTION.ASC ? 'urutkan naik' : 'urutkan turun');
</script>

<Table.Head aria-sort={isActive ? ariaSort : undefined}>
	<Button
		href={onSort ? undefined : href}
		onclick={onSort ? () => onSort(next) : undefined}
		variant="ghost"
		size="sm"
		title={hint}
		data-sveltekit-noscroll
	>
		{label}
		{#if isDescending}
			<ArrowDownIcon />
		{:else if isActive}
			<ArrowUpIcon />
		{:else}
			<ArrowUpDownIcon class="text-muted-foreground" />
		{/if}
	</Button>
</Table.Head>
