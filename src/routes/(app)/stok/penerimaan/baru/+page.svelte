<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import ReceiptForm from '#lib/features/purchasing/components/receipt-form.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Catat Penerimaan · IHC</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
	<PageHeader
		title="Catat Penerimaan Barang"
		back={{ href: resolve('/(app)/stok/penerimaan'), label: 'Penerimaan Barang' }}
	/>

	{#if data.suppliers.length === 0}
		<Empty.Root>
			<Empty.Header>
				<Empty.Title>Belum ada pemasok aktif</Empty.Title>
			</Empty.Header>
			<Empty.Content>
				<Button href={resolve('/(app)/stok/pemasok')}>Kelola pemasok</Button>
			</Empty.Content>
		</Empty.Root>
	{:else}
		<Card.Root>
			<Card.Content>
				<ReceiptForm data={data.form} suppliers={data.suppliers} items={data.items} />
			</Card.Content>
		</Card.Root>
	{/if}
</div>
