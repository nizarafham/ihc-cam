<script lang="ts">
	import { resolve } from '$app/paths';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { ROLE_LABEL } from '#lib/features/account/constants.ts';
	import { formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const clinicTiles = $derived(
		data.clinic
			? [
					{
						label: 'Kunjungan berjalan',
						value: data.clinic.activeVisits,
						href: resolve('/(app)/kunjungan')
					},
					{
						label: 'Menunggu dokter',
						value: data.clinic.waitingDoctor,
						href: resolve('/(app)/kunjungan')
					},
					{
						label: 'Kontrol jatuh tempo',
						value: data.clinic.followUpsDue,
						href: resolve('/(app)/kunjungan/follow-up')
					},
					{
						label: 'Stok menipis',
						value: data.clinic.lowStock,
						href: resolve('/(app)/stok/menipis')
					}
				]
			: []
	);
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

	{#if data.clinic}
		<Card.Root>
			<Card.Header>
				<Card.Title>Ringkasan IHC</Card.Title>
			</Card.Header>
			<Card.Content class="grid gap-4 sm:grid-cols-2">
				{#each clinicTiles as tile (tile.label)}
					<div class="flex items-center justify-between gap-2 rounded-md border p-3">
						<div>
							<p class="text-sm text-muted-foreground">{tile.label}</p>
							<p class="text-2xl font-semibold">{formatNumber(tile.value)}</p>
						</div>
						{#if data.clinic.canOpenPages}
							<ViewButton href={tile.href} />
						{/if}
					</div>
				{/each}
			</Card.Content>
		</Card.Root>
	{/if}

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
