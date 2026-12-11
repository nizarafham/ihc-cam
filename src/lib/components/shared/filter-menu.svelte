<script lang="ts">
	import { page } from '$app/state';
	import ListFilterIcon from '@lucide/svelte/icons/list-filter';
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { LIST_PARAM, queryHref } from '#lib/list-query.ts';
	import KeepParams from './keep-params.svelte';

	// Ikon filter halaman. `fields` adalah parameter URL yang diisi oleh isian di dalamnya.
	let { fields, children }: { fields: string[]; children: Snippet } = $props();

	let open = $state(false);
	const close = () => (open = false);

	const ownParams = $derived([...fields, LIST_PARAM.PAGE]);
	const activeCount = $derived(fields.filter((name) => page.url.searchParams.get(name)).length);
	const clearHref = $derived(
		queryHref(page.url.searchParams, Object.fromEntries(ownParams.map((name) => [name, null])))
	);
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant={activeCount > 0 ? 'default' : 'secondary'}
				size={activeCount > 0 ? 'default' : 'icon'}
				aria-label={activeCount > 0 ? `Filter, ${activeCount} aktif` : 'Filter'}
				title="Filter"
			>
				<ListFilterIcon />
				{#if activeCount > 0}{activeCount}{/if}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content align="end">
		<form method="GET" class="space-y-4" onsubmit={close}>
			<KeepParams except={ownParams} />
			{@render children()}
			<div class="flex gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				{#if activeCount > 0}
					<Button href={clearHref} variant="destructive" size="sm" onclick={close}>
						Hapus filter
					</Button>
				{/if}
			</div>
		</form>
	</Popover.Content>
</Popover.Root>
