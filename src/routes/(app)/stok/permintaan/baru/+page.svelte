<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import RequestForm from '#lib/features/stock-request/components/request-form.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Buat Permintaan Stok · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Buat Permintaan Stok"
		back={{ href: resolve('/(app)/stok/permintaan'), label: 'Permintaan Stok' }}
	/>

	{#if data.locations.length === 0}
		<EmptyState title="Akun Anda belum ditugaskan ke klinik. Hubungi Admin IHC." />
	{:else}
		<Card.Root>
			<Card.Content>
				<RequestForm data={data.form} locations={data.locations} items={data.items} />
			</Card.Content>
		</Card.Root>
	{/if}
</div>
