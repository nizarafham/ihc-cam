<script lang="ts">
	import { page } from '$app/state';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';

	// Pilihan di dalam FilterMenu. Tanpa `allLabel`, salah satu pilihan selalu terpilih.
	type Props = {
		name: string;
		label: string;
		options: { value: string; label: string }[];
		allLabel?: string;
		selected?: string;
	};

	let { name, label, options, allLabel, selected }: Props = $props();

	// Select tidak menerima nilai kosong sebagai pilihan.
	const ALL = 'semua';

	const id = $props.id();
	let value = $derived(selected ?? page.url.searchParams.get(name) ?? '');
	const selectedLabel = $derived(
		options.find((option) => option.value === value)?.label ?? allLabel ?? 'Pilih'
	);
</script>

<div class="space-y-2">
	<Label for={id}>{label}</Label>
	<input type="hidden" {name} {value} />
	<Select.Root
		type="single"
		value={value || ALL}
		onValueChange={(next: string) => (value = next === ALL ? '' : next)}
	>
		<Select.Trigger {id} class="w-full">{selectedLabel}</Select.Trigger>
		<Select.Content>
			{#if allLabel}<Select.Item value={ALL} label={allLabel} />{/if}
			{#each options as option (option.value)}
				<Select.Item value={option.value} label={option.label} />
			{/each}
		</Select.Content>
	</Select.Root>
</div>
