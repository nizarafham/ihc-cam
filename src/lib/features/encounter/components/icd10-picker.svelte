<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { icd10Code } from '../schema.ts';

	type Option = { code: string; name: string };

	type Props = { codes: readonly Option[]; onSelect: (option: Option) => void };

	let { codes, onSelect }: Props = $props();

	let open = $state(false);
	let search = $state('');

	// Kode di luar daftar tetap bisa dipakai, jadi dokter tidak pernah terhalang (D-63).
	const customCode = $derived.by(() => {
		const parsed = icd10Code.safeParse(search);
		if (!parsed.success || codes.some((option) => option.code === parsed.data)) return null;
		return parsed.data;
	});

	function choose(option: Option) {
		onSelect(option);
		open = false;
		search = '';
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} type="button" variant="outline">
				<PlusIcon />
				Tambah diagnosis
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-80 p-0 sm:w-96" align="start">
		<!-- Tanpa disableInitialScroll, daftar menggulir ke item pertama sebelum pop-up berada di posisinya, jadi halaman loncat ke atas. -->
		<Command.Root disableInitialScroll>
			<Command.Input bind:value={search} placeholder="Cari kode atau nama penyakit" />
			<Command.List>
				<Command.Empty>Tidak ada di daftar. Ketik kode ICD-10, misalnya J06.9.</Command.Empty>
				<Command.Group>
					{#each codes as option (option.code)}
						<Command.Item value={`${option.code} ${option.name}`} onSelect={() => choose(option)}>
							<span class="font-mono text-xs text-muted-foreground">{option.code}</span>
							<span class="truncate">{option.name}</span>
						</Command.Item>
					{/each}
				</Command.Group>
			</Command.List>
		</Command.Root>
		{#if customCode}
			<div class="border-t p-1">
				<Button
					type="button"
					variant="ghost"
					size="sm"
					class="w-full justify-start"
					onclick={() => choose({ code: customCode, name: '' })}
				>
					Pakai kode {customCode}
				</Button>
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
