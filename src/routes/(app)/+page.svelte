<script lang="ts">
	import { resolve } from '$app/paths';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { ROLE_LABEL } from '#lib/features/account/constants.ts';
	import { formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Beranda · IHC</title>
</svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<h1 class="text-2xl font-semibold">Selamat datang, {data.user.name}</h1>
	<Card.Root>
		<Card.Header>
			<Card.Title>Role Anda</Card.Title>
		</Card.Header>
		<Card.Content class="flex flex-wrap gap-2">
			{#each data.roles as role (role)}
				<StatusBadge tone="info">{ROLE_LABEL[role]}</StatusBadge>
			{:else}
				<p class="text-sm text-muted-foreground">
					Akun Anda belum punya role. Hubungi Admin IHC untuk mendapatkan akses.
				</p>
			{/each}
		</Card.Content>
	</Card.Root>

	{#if data.lowStockCount !== null}
		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					Stok Menipis
					<StatusBadge tone={data.lowStockCount > 0 ? 'danger' : 'success'}>
						{formatNumber(data.lowStockCount)}
					</StatusBadge>
				</Card.Title>
			</Card.Header>
			{#if data.lowStockCount > 0}
				<Card.Footer>
					<ViewButton href={resolve('/(app)/stok/menipis')} />
				</Card.Footer>
			{/if}
		</Card.Root>
	{/if}
</div>
