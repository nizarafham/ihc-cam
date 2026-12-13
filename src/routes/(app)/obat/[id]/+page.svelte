<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import SaveIcon from '@lucide/svelte/icons/save';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleActive from '#lib/components/shared/toggle-active.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ItemFields from '#lib/features/catalog/components/item-fields.svelte';
	import ItemUnitForm from '#lib/features/catalog/components/item-unit-form.svelte';
	import { itemSchema } from '#lib/features/catalog/schema.ts';
	import { formatDateTime, formatRupiah } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = actionForm(
		untrack(() => data.itemForm),
		{
			validators: zod4Client(itemSchema),
			resetForm: false,
			confirm: { title: 'Simpan perubahan item?', label: 'Simpan' }
		}
	);
	const { enhance, submitting } = form;

	let unitSort = $state.raw(DEFAULT_SORT);
	let minimumSort = $state.raw(DEFAULT_SORT);
	let priceSort = $state.raw(DEFAULT_SORT);
	const unitRows = $derived(numberRows(data.itemUnits, unitSort));
	const minimumRows = $derived(numberRows(data.minimums, minimumSort));
	const priceRows = $derived(numberRows(data.prices, priceSort));

	const activeUnitIds = $derived(
		new Set(data.itemUnits.filter((row) => row.isActive).map((row) => row.unitId))
	);
	const addableUnits = $derived(data.units.filter((unit) => !activeUnitIds.has(unit.id)));
</script>

<svelte:head>
	<title>{data.item.name} · Obat dan BHP · IHC</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title={data.item.name}
		subtitle={data.item.code}
		back={{ href: resolve('/(app)/obat'), label: 'Obat dan BHP' }}
	>
		{#snippet badges()}
			<ActiveBadge isActive={data.item.isActive} />
		{/snippet}
		<ToggleActive name={data.item.name} isActive={data.item.isActive} />
	</PageHeader>

	<Card.Root>
		<Card.Header>
			<Card.Title>Data item</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/simpan" class="space-y-4" use:enhance>
				<ItemFields
					{form}
					units={data.units}
					locked={data.hasTransactions ? { baseUnitName: data.item.baseUnitName } : undefined}
				/>
				<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Satuan dan konversi</Card.Title>
			<Card.Action>
				<FormDialog label="Tambah satuan" icon={PlusIcon} title="Tambah satuan konversi" size="sm">
					{#snippet children(close)}
						<ItemUnitForm
							data={data.unitForm}
							units={addableUnits}
							baseUnitName={data.item.baseUnitName}
							onDone={close}
						/>
					{/snippet}
				</FormDialog>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<SortHead
							label="No."
							by={SORT_BY.NUMBER}
							sort={unitSort}
							onSort={(next: Sort) => (unitSort = next)}
						/>
						<Table.Head>Satuan</Table.Head>
						<Table.Head>Isi</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head>Aksi</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each unitRows as { row, no } (row.id)}
						<Table.Row>
							<Table.Cell>{no}</Table.Cell>
							<Table.Cell>{row.unitName}</Table.Cell>
							<Table.Cell>
								{row.factor === 1 ? 'Satuan dasar' : `${row.factor} ${data.item.baseUnitName}`}
							</Table.Cell>
							<Table.Cell>
								<ActiveBadge isActive={row.isActive} />
							</Table.Cell>
							<Table.Cell>
								{#if row.isActive && row.factor !== 1}
									<ActionButton
										action="?/nonaktifkanSatuan"
										confirm={{
											title: `Nonaktifkan satuan ${row.unitName}?`,
											label: 'Nonaktifkan',
											tone: 'danger'
										}}
										fields={{ itemUnitId: row.id }}
										tone="danger"
										size="sm"
									>
										<PowerOffIcon />
										Nonaktifkan
									</ActionButton>
								{/if}
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Stok minimum per lokasi</Card.Title>
		</Card.Header>
		<Card.Content>
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<SortHead
							label="No."
							by={SORT_BY.NUMBER}
							sort={minimumSort}
							onSort={(next: Sort) => (minimumSort = next)}
						/>
						<Table.Head>Lokasi</Table.Head>
						<Table.Head>Stok minimum</Table.Head>
						<Table.Head>Aksi</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each minimumRows as { row: location, no } (location.id)}
						{@const formId = `stok-minimum-${location.id}`}
						<Table.Row>
							<Table.Cell>{no}</Table.Cell>
							<Table.Cell>{location.name}</Table.Cell>
							<Table.Cell>
								<div class="flex items-center justify-center gap-2">
									<Input
										form={formId}
										name="minQty"
										type="number"
										min="0"
										value={location.minQty ?? 0}
										class="w-32"
										aria-label="Stok minimum {location.name}"
									/>
									{data.item.baseUnitName}
								</div>
							</Table.Cell>
							<Table.Cell>
								<ActionButton
									{formId}
									action="?/stokMinimum"
									confirm={{ title: `Simpan stok minimum ${location.name}?`, label: 'Simpan' }}
									fields={{ locationId: location.id }}
									size="sm"
								>
									<SaveIcon />
									Simpan
								</ActionButton>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Harga per perusahaan</Card.Title>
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
						<Table.Head>Harga per {data.item.baseUnitName}</Table.Head>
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
									<p>{formatRupiah(price.unitPriceCents ?? 0)}</p>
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
								Belum ada klinik aktif.
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>
</div>
