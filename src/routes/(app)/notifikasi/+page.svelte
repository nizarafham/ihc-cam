<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import CheckCheckIcon from '@lucide/svelte/icons/check-check';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import { toastResult, type ActionData } from '#lib/components/shared/action-toast.ts';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { WAITING_WORK } from '#lib/features/notification/constants.ts';
	import { waitingHref } from '#lib/features/notification/waiting-href.ts';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Membuka notifikasi = menandainya dibaca, lalu pindah ke halaman terkait.
	const open: SubmitFunction<ActionData, ActionData> = () => {
		return async ({ result, update }) => {
			toastResult(result);
			if (result.type === 'redirect') await update();
		};
	};
</script>

<svelte:head>
	<title>Notifikasi · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader title="Notifikasi">
		{#if data.unread > 0}
			<ActionButton
				action="?/bacaSemua"
				tone="info"
				confirm={{ title: 'Tandai semua notifikasi dibaca?', label: 'Tandai dibaca' }}
			>
				<CheckCheckIcon />
				Tandai semua dibaca
			</ActionButton>
		{/if}
	</PageHeader>

	{#if data.waiting.length > 0}
		<Card.Root>
			<Card.Header>
				<Card.Title>Menunggu tindakan Anda</Card.Title>
			</Card.Header>
			<Card.Content>
				<ul class="divide-y">
					{#each data.waiting as work (work.kind)}
						<li class="flex items-center gap-3 py-3">
							<span class="min-w-0 flex-1 text-sm font-medium">
								{WAITING_WORK[work.kind].label}
							</span>
							<StatusBadge tone="danger">{formatNumber(work.total)}</StatusBadge>
							<ViewButton href={waitingHref(work.kind)} />
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
	{/if}

	{#if data.notifications.length > 0}
		<Card.Root>
			<Card.Header>
				<Card.Title>Pemberitahuan</Card.Title>
			</Card.Header>
			<Card.Content>
				<ul class="divide-y">
					{#each data.notifications as item (item.id)}
						<li class="flex items-center gap-3 py-3">
							<span
								class="size-2 shrink-0 rounded-full {item.readAt ? '' : 'bg-destructive'}"
								aria-hidden="true"
							></span>
							<div class="min-w-0 flex-1 text-sm">
								<p class={item.readAt ? 'text-muted-foreground' : 'font-semibold'}>
									{item.title}
									{#if !item.readAt}<span class="sr-only">(belum dibaca)</span>{/if}
								</p>
								<p class="break-words text-muted-foreground">{item.body}</p>
								<p class="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
							</div>
							<form method="POST" action="?/buka" use:enhance={open}>
								<input type="hidden" name="notificationId" value={item.id} />
								<Button type="submit" variant="secondary" size="sm">
									<EyeIcon />
									Lihat
								</Button>
							</form>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
		<ListPagination total={data.total} paging={data.paging} />
	{:else if data.waiting.length === 0}
		<EmptyState title="Belum ada notifikasi" />
	{/if}
</div>
