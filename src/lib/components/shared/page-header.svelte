<script lang="ts">
	import type { Snippet } from 'svelte';
	import BackButton from './back-button.svelte';

	// Judul halaman. `children` adalah tombol di kanan.
	type Props = {
		title: string;
		subtitle?: string;
		back?: { href: string; label: string };
		badges?: Snippet;
		children?: Snippet;
	};

	let { title, subtitle, back, badges, children }: Props = $props();
</script>

<div class="space-y-2">
	{#if back}
		<BackButton {...back} />
	{/if}
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h1 class="flex flex-wrap items-center gap-2 text-2xl font-semibold">
				{title}
				{@render badges?.()}
			</h1>
			{#if subtitle}<p class="text-sm text-muted-foreground">{subtitle}</p>{/if}
		</div>
		{#if children}
			<div class="flex flex-wrap items-center gap-2">{@render children()}</div>
		{/if}
	</div>
</div>
