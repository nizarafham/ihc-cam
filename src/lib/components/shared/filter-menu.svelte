<script lang="ts">
	import { page } from '$app/state';
	import ListFilterIcon from '@lucide/svelte/icons/list-filter';
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { LIST_PARAM, listParam, queryHref } from '#lib/list-query.ts';
	import KeepParams from './keep-params.svelte';

	// Ikon filter halaman. `fields` adalah parameter URL yang diisi oleh isian di dalamnya.
	// `prefix` dan `label` untuk filter daftar kedua dan seterusnya di satu halaman.
	type Props = { fields: string[]; prefix?: string; label?: string; children: Snippet };

	let { fields, prefix, label = 'Filter', children }: Props = $props();

	let open = $state(false);
	const close = () => (open = false);

	const ownParams = $derived([...fields, listParam(LIST_PARAM.PAGE, prefix)]);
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
				aria-label={activeCount > 0 ? `${label}, ${activeCount} aktif` : label}
				title={label}
			>
				<ListFilterIcon />
				{#if activeCount > 0}{activeCount}{/if}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content align="end">
		<form
			method="GET"
			class="space-y-4"
			onsubmit={close}
			data-sveltekit-noscroll={prefix ? true : undefined}
		>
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
