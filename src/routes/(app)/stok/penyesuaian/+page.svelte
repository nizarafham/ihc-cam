<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import ItemPicker from '#lib/features/catalog/components/item-picker.svelte';
	import AdjustmentForm from '#lib/features/inventory/components/adjustment-form.svelte';
	import { formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let locationId = $derived(data.location ? String(data.location.id) : '');
	let itemId = $derived(data.item?.id);
	const locationLabel = $derived(
		data.locations.find((location) => String(location.id) === locationId)?.name ?? 'Pilih lokasi'
	);
	const totalQty = $derived(data.batches.reduce((sum, batch) => sum + batch.qty, 0));
</script>

<svelte:head>
	<title>Stok Awal dan Penyesuaian · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader
		title="Stok Awal dan Penyesuaian"
		back={{ href: resolve('/(app)/stok'), label: 'Stok' }}
	/>

	<Card.Root>
		<Card.Header>
			<Card.Title>1. Pilih lokasi dan item</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="GET" class="flex flex-wrap items-end gap-4">
				<div class="min-w-48 flex-1 space-y-2">
					<Label for="lokasi">Lokasi</Label>
					<Select.Root
						type="single"
						name="lokasi"
						value={locationId}
						onValueChange={(value: string) => (locationId = value)}
					>
						<Select.Trigger id="lokasi" class="w-full">{locationLabel}</Select.Trigger>
						<Select.Content>
							{#each data.locations as location (location.id)}
								<Select.Item value={String(location.id)} label={location.name} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>
				<div class="min-w-48 flex-1 space-y-2">
					<Label for="item">Item</Label>
					<ItemPicker id="item" items={data.items} name="item" bind:value={itemId} />
				</div>
				<Button type="submit" variant="secondary">Pilih</Button>
			</form>
		</Card.Content>
	</Card.Root>

	{#if data.form && data.location && data.item}
		<Card.Root>
			<Card.Header>
				<Card.Title>2. Catat pergerakan</Card.Title>
				<Card.Description>
					{data.item.name} di {data.location.name}. Saldo saat ini {formatNumber(totalQty)}
					{data.item.baseUnitName}.
				</Card.Description>
			</Card.Header>
			<Card.Content>
				{#key `${data.location.id}:${data.item.id}`}
					<AdjustmentForm data={data.form} item={data.item} batches={data.batches} />
				{/key}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
