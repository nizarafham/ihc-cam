<script lang="ts">
	import { page } from '$app/state';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { formatNumber } from '#lib/format.ts';
	import { WAITING_WORK, type WaitingWork } from '../constants.ts';
	import { waitingHref } from '../waiting-href.ts';

	let { waiting }: { waiting: readonly WaitingWork[] } = $props();

	// Arti angka merah di menu yang sedang dibuka. Yang daftarnya sudah tampil tidak disebut lagi.
	const items = $derived(
		waiting
			.filter((work) => WAITING_WORK[work.kind].route === page.route.id)
			.map((work) => ({ ...work, href: waitingHref(work.kind) }))
			.filter((work) => new URL(work.href, page.url.href).href !== page.url.href)
	);
</script>

{#if items.length > 0}
	<ul
		class="divide-y rounded-md border bg-card px-4 print:hidden"
		aria-label="Menunggu tindakan Anda"
	>
		{#each items as item (item.kind)}
			<li class="flex items-center gap-3 py-2 text-sm">
				<StatusBadge tone="danger">{formatNumber(item.total)}</StatusBadge>
				<span class="min-w-0 flex-1">{WAITING_WORK[item.kind].label}</span>
				<ViewButton href={item.href} />
			</li>
		{/each}
	</ul>
{/if}
