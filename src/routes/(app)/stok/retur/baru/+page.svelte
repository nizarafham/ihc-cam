<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import ReturnForm from '#lib/features/stock-return/components/return-form.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let locationId = $derived(data.location ? String(data.location.id) : '');
	const locationLabel = $derived(
		data.locations.find((location) => String(location.id) === locationId)?.name ?? 'Pilih klinik'
	);
</script>

<svelte:head>
	<title>Buat Retur · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Buat Retur"
		back={{ href: resolve('/(app)/stok/retur'), label: 'Retur Stok' }}
	/>

	{#if data.locations.length === 0}
		<EmptyState title="Akun Anda belum ditugaskan ke klinik. Hubungi Admin IHC." />
	{:else}
		{#if data.locations.length > 1}
			<form method="GET" class="flex flex-wrap items-center gap-2">
				<Select.Root
					type="single"
					name="lokasi"
					value={locationId}
					onValueChange={(value: string) => (locationId = value)}
				>
					<Select.Trigger class="w-64" aria-label="Klinik">{locationLabel}</Select.Trigger>
					<Select.Content>
						{#each data.locations as location (location.id)}
							<Select.Item value={String(location.id)} label={location.name} />
						{/each}
					</Select.Content>
				</Select.Root>
				<Button type="submit" variant="secondary">Pilih</Button>
			</form>
		{/if}

		{#if data.location && data.form}
			{#if data.batches.length === 0}
				<EmptyState title="Tidak ada stok" />
			{:else}
				<Card.Root>
					<Card.Header>
						<Card.Title>{data.location.name}</Card.Title>
					</Card.Header>
					<Card.Content>
						{#key data.location.id}
							<ReturnForm data={data.form} batches={data.batches} />
						{/key}
					</Card.Content>
				</Card.Root>
			{/if}
		{/if}
	{/if}
</div>
