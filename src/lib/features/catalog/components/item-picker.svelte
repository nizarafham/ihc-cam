<script lang="ts">
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import { tick } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';

	type Option = { id: number; code: string; name: string };

	type Props = {
		items: readonly Option[];
		id?: string;
		value?: number;
		// Jika diisi, nilai ikut terkirim lewat input tersembunyi (form GET atau form biasa).
		name?: string;
		placeholder?: string;
		onSelect?: (item: Option) => void;
	};

	let {
		items,
		value = $bindable(),
		name,
		placeholder = 'Pilih item',
		onSelect,
		id
	}: Props = $props();

	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);

	const selected = $derived(items.find((item) => item.id === value));

	async function choose(item: Option) {
		value = item.id;
		onSelect?.(item);
		open = false;
		await tick();
		trigger?.focus();
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger bind:ref={trigger}>
		{#snippet child({ props })}
			<Button
				{...props}
				{id}
				variant="outline"
				role="combobox"
				aria-expanded={open}
				class="w-full justify-between font-normal"
			>
				<span class="truncate">
					{selected ? `${selected.code} · ${selected.name}` : placeholder}
				</span>
				<ChevronsUpDownIcon class="opacity-50" />
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-80 p-0 sm:w-96" align="start">
		<!-- Tanpa disableInitialScroll, daftar menggulir ke item pertama sebelum pop-up berada di posisinya, jadi halaman loncat ke atas. -->
		<Command.Root disableInitialScroll>
			<Command.Input placeholder="Cari kode atau nama" />
			<Command.List>
				<Command.Empty>Item tidak ditemukan.</Command.Empty>
				<Command.Group>
					{#each items as item (item.id)}
						<Command.Item
							value={`${item.code} ${item.name}`}
							data-checked={item.id === value}
							onSelect={() => choose(item)}
						>
							<span class="font-mono text-xs text-muted-foreground">{item.code}</span>
							<span class="truncate">{item.name}</span>
						</Command.Item>
					{/each}
				</Command.Group>
			</Command.List>
		</Command.Root>
	</Popover.Content>
</Popover.Root>
{#if name}
	<input type="hidden" {name} value={value ?? ''} />
{/if}
