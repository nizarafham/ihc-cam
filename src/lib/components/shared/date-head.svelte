<script lang="ts">
	import { page } from '$app/state';
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { LIST_PARAM, queryHref, SORT_BY, SORT_DIRECTION, type Sort } from '#lib/list-query.ts';
	import KeepParams from './keep-params.svelte';

	// Kepala kolom tanggal: mengurutkan dan menyaring rentang tanggal lewat URL.
	let { label, sort }: { label: string; sort: Sort } = $props();

	const id = $props.id();
	let open = $state(false);
	const close = () => (open = false);

	const params = $derived(page.url.searchParams);
	const isSorted = $derived(sort.by === SORT_BY.DATE);
	const isDescending = $derived(isSorted && sort.direction === SORT_DIRECTION.DESC);
	const ariaSort = $derived(isDescending ? 'descending' : 'ascending');
	const hasRange = $derived(Boolean(params.get(LIST_PARAM.FROM) || params.get(LIST_PARAM.UNTIL)));

	const sortOptions = [
		{ label: 'Terlama dulu', direction: SORT_DIRECTION.ASC, icon: ArrowUpIcon },
		{ label: 'Terbaru dulu', direction: SORT_DIRECTION.DESC, icon: ArrowDownIcon }
	];
	const rangeFields = [
		{ name: LIST_PARAM.FROM, label: 'Dari tanggal' },
		{ name: LIST_PARAM.UNTIL, label: 'Sampai tanggal' }
	];
	const rangeParams = [LIST_PARAM.FROM, LIST_PARAM.UNTIL, LIST_PARAM.PAGE];

	const sortHref = (direction: string) =>
		queryHref(params, {
			[LIST_PARAM.SORT]: SORT_BY.DATE,
			[LIST_PARAM.DIRECTION]: direction,
			[LIST_PARAM.PAGE]: null
		});
	const clearHref = $derived(
		queryHref(params, Object.fromEntries(rangeParams.map((name) => [name, null])))
	);
</script>

<Table.Head aria-sort={isSorted ? ariaSort : undefined}>
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant={hasRange ? 'secondary' : 'ghost'} size="sm">
					{label}
					{#if isDescending}
						<ArrowDownIcon />
					{:else if isSorted}
						<ArrowUpIcon />
					{:else}
						<CalendarIcon class="text-muted-foreground" />
					{/if}
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-64">
			<div class="grid gap-1">
				{#each sortOptions as option (option.direction)}
					<Button
						href={sortHref(option.direction)}
						variant={isSorted && sort.direction === option.direction ? 'secondary' : 'ghost'}
						size="sm"
						class="justify-start"
						onclick={close}
						data-sveltekit-noscroll
					>
						<option.icon />
						{option.label}
					</Button>
				{/each}
			</div>
			<form method="GET" class="space-y-3 border-t pt-4" onsubmit={close} data-sveltekit-noscroll>
				<KeepParams except={rangeParams} />
				{#each rangeFields as field (field.name)}
					<div class="space-y-2">
						<Label for="{id}-{field.name}">{field.label}</Label>
						<Input
							id="{id}-{field.name}"
							name={field.name}
							type="date"
							value={params.get(field.name) ?? ''}
						/>
					</div>
				{/each}
				<div class="flex gap-2">
					<Button type="submit" size="sm">Terapkan</Button>
					{#if hasRange}
						<Button href={clearHref} variant="destructive" size="sm" onclick={close}>Hapus</Button>
					{/if}
				</div>
			</form>
		</Popover.Content>
	</Popover.Root>
</Table.Head>
