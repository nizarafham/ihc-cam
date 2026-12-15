<script lang="ts">
	import { resolve } from '$app/paths';
	import SaveIcon from '@lucide/svelte/icons/save';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatDateTime, formatRupiah } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let priceSort = $state.raw(DEFAULT_SORT);
	const priceRows = $derived(numberRows(data.prices, priceSort));
</script>

<svelte:head>
	<title>{data.procedure.name} · Tindakan · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title={data.procedure.name}
		subtitle={data.procedure.code}
		back={{ href: resolve('/(app)/tindakan'), label: 'Tindakan' }}
	>
		{#snippet badges()}
			<ActiveBadge isActive={data.procedure.isActive} />
		{/snippet}
	</PageHeader>

	<Card.Root>
		<Card.Header>
			<Card.Title>Harga per perusahaan</Card.Title>
			<Card.Description>Isi 0 jika tindakan ini gratis untuk perusahaan tersebut.</Card.Description>
			<Card.Action class="flex gap-2">
				<ExportButtons
					report={REPORT.PROCEDURE_PRICES}
					total={data.prices.length}
					ownerId={data.procedure.id}
				/>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<SortHead
							label="No."
							by={SORT_BY.NUMBER}
							sort={priceSort}
							onSort={(next: Sort) => (priceSort = next)}
						/>
						<Table.Head>Perusahaan</Table.Head>
						<Table.Head>Harga per tindakan</Table.Head>
						<Table.Head>Terakhir diubah</Table.Head>
						<Table.Head>Aksi</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each priceRows as { row: price, no } (price.companyId)}
						{@const formId = `harga-${price.companyId}`}
						<Table.Row>
							<Table.Cell>{no}</Table.Cell>
							<Table.Cell>{price.companyName}</Table.Cell>
							<Table.Cell>
								<Input
									form={formId}
									name="unitPrice"
									type="number"
									min="0"
									step="0.01"
									value={price.unitPriceCents === null ? '' : price.unitPriceCents / 100}
									class="mx-auto w-40"
									aria-label="Harga {price.companyName}"
								/>
							</Table.Cell>
							<Table.Cell>
								{#if price.changedAt}
									<p>
										{price.unitPriceCents === 0
											? 'Gratis'
											: formatRupiah(price.unitPriceCents ?? 0)}
									</p>
									<p class="text-xs text-muted-foreground">
										{price.changedByName}, {formatDateTime(price.changedAt)}
									</p>
								{:else}
									<span class="text-muted-foreground">Belum diatur</span>
								{/if}
							</Table.Cell>
							<Table.Cell>
								<ActionButton
									{formId}
									action="?/harga"
									confirm={{ title: `Simpan harga untuk ${price.companyName}?`, label: 'Simpan' }}
									fields={{ companyId: price.companyId }}
									size="sm"
								>
									<SaveIcon />
									Simpan
								</ActionButton>
							</Table.Cell>
						</Table.Row>
					{:else}
						<Table.Row>
							<Table.Cell colspan={5} class="text-muted-foreground">
								Belum ada IHC aktif.
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>
</div>
