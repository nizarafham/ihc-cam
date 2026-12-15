<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BellIcon from '@lucide/svelte/icons/bell';
	import { Button } from '#lib/components/ui/button/index.js';
	import { badgeText } from '../summary.ts';

	let { total }: { total: number } = $props();

	const isOpen = $derived(page.route.id === '/(app)/notifikasi');
</script>

<!-- Menekan lonceng di halamannya sendiri memuat ulang, supaya notifikasi yang baru masuk ikut tampil. -->
<Button
	href={resolve('/(app)/notifikasi')}
	variant="ghost"
	size="icon"
	class="relative"
	aria-label={total > 0 ? `Notifikasi, ${total} perlu dilihat` : 'Notifikasi'}
	data-sveltekit-reload={isOpen ? true : undefined}
>
	<BellIcon />
	{#if total > 0}
		<span
			class="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-xs leading-none font-medium text-background tabular-nums"
		>
			{badgeText(total)}
		</span>
	{/if}
</Button>
