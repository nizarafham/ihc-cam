<script lang="ts">
	import { page } from '$app/state';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	// Isian angka bulat positif di dalam FilterMenu.
	let { label, name }: { label: string; name: string } = $props();

	const id = $props.id();
</script>

<div class="space-y-2">
	<Label for={id}>{label}</Label>
	<Input
		{id}
		{name}
		type="number"
		min="1"
		step="1"
		inputmode="numeric"
		value={page.url.searchParams.get(name) ?? ''}
	/>
</div>
