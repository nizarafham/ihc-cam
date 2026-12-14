<script lang="ts">
	import { resolve } from '$app/paths';
	import ImageOffIcon from '@lucide/svelte/icons/image-off';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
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
	<Dialog.Root>
		<Dialog.Trigger
			aria-label="Lihat foto {name}"
			class={cn(
				box,
				'mx-auto block cursor-zoom-in overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
			)}
		>
			<img {src} alt="" loading="lazy" class="size-full object-contain" />
		</Dialog.Trigger>
		<Dialog.Content class="max-h-svh overflow-y-auto sm:max-w-xl">
			<Dialog.Header>
				<Dialog.Title>{name}</Dialog.Title>
			</Dialog.Header>
			<img
				{src}
				alt="Foto {name}"
				class="aspect-square w-full rounded-md border bg-muted object-contain"
			/>
		</Dialog.Content>
	</Dialog.Root>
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
