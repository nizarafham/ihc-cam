<script lang="ts">
	import { resolve } from '$app/paths';
	import ImageOffIcon from '@lucide/svelte/icons/image-off';
	import { cn } from '#lib/utils.js';

	// `version` berganti setiap foto diganti, jadi foto lama di cache browser tidak ikut tampil.
	type Props = { itemId: number; name: string; version: number | null; size?: 'sm' | 'lg' };

	let { itemId, name, version, size = 'sm' }: Props = $props();

	const src = $derived(
		version === null
			? null
			: `${resolve('/(app)/obat/[id]/foto', { id: String(itemId) })}?v=${version}`
	);
	const box = $derived(size === 'sm' ? 'size-10' : 'size-40');
</script>

{#if src}
	<img
		{src}
		alt="Foto {name}"
		loading="lazy"
		class={cn(box, 'mx-auto rounded-md border bg-muted object-contain')}
	/>
{:else}
	<div
		class={cn(
			box,
			'mx-auto flex items-center justify-center rounded-md border bg-muted text-muted-foreground'
		)}
		title="Belum ada foto"
	>
		<ImageOffIcon class="size-4" />
		<span class="sr-only">Belum ada foto</span>
	</div>
{/if}
