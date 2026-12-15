<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import SaveIcon from '@lucide/svelte/icons/save';
	import { untrack } from 'svelte';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleActive from '#lib/components/shared/toggle-active.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ItemFields from '#lib/features/catalog/components/item-fields.svelte';
	import ItemPhotoForm from '#lib/features/catalog/components/item-photo-form.svelte';
	import ItemPhoto from '#lib/features/catalog/components/item-photo.svelte';
	import ItemUnitForm from '#lib/features/catalog/components/item-unit-form.svelte';
	import { ITEM_DETAIL_LIST } from '#lib/features/catalog/constants.ts';
	import { itemSchema } from '#lib/features/catalog/schema.ts';
	import { formatDateTime, formatRupiah } from '#lib/format.ts';
	import { DEFAULT_SORT, LIST_PARAM, listParam, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { numberRows, rowNumber } from '#lib/table-rows.ts';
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
	const unitRows = $derived(numberRows(data.itemUnits, unitSort));

	const minimumSearch = listParam(LIST_PARAM.SEARCH, ITEM_DETAIL_LIST.MINIMUM);
	const priceSearch = listParam(LIST_PARAM.SEARCH, ITEM_DETAIL_LIST.PRICE);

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
			<Card.Title>Foto</Card.Title>
			<Card.Action>
				<FormDialog
					label={data.photoVersion === null ? 'Unggah foto' : 'Ganti foto'}
					icon={ImageUpIcon}
					title={data.photoVersion === null ? 'Unggah foto' : 'Ganti foto'}
					size="sm"
				>
					{#snippet children(close)}
						<ItemPhotoForm data={data.photoForm} onDone={close} />
					{/snippet}
				</FormDialog>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			<ItemPhoto
				itemId={data.item.id}
				name={data.item.name}
				version={data.photoVersion}
				size="lg"
			/>
		</Card.Content>
	</Card.Root>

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
			<Card.Action class="flex gap-2">
				<ExportButtons
					report={REPORT.ITEM_MINIMUMS}
					total={data.minimums.total}
					ownerId={data.item.id}
				/>
				<FilterMenu
					fields={[minimumSearch]}
					prefix={ITEM_DETAIL_LIST.MINIMUM}
					label="Filter lokasi"
				>
					<FilterSearch label="Nama lokasi atau perusahaan" name={minimumSearch} />
				</FilterMenu>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			{#if data.minimums.total === 0}
				<p class="text-sm text-muted-foreground">Tidak ada lokasi yang cocok.</p>
			{:else}
				<ListTable
					total={data.minimums.total}
					paging={data.minimums.paging}
					prefix={ITEM_DETAIL_LIST.MINIMUM}
				>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								sort={data.minimums.paging.sort}
								prefix={ITEM_DETAIL_LIST.MINIMUM}
							/>
							<Table.Head>Lokasi</Table.Head>
							<Table.Head>Stok minimum</Table.Head>
							<Table.Head>Aksi</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.minimums.minimums as location, index (location.id)}
							{@const formId = `stok-minimum-${location.id}`}
							<Table.Row>
								<Table.Cell>
									{rowNumber(index, data.minimums.total, data.minimums.paging)}
								</Table.Cell>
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
				</ListTable>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Harga per perusahaan</Card.Title>
			<Card.Action class="flex gap-2">
				<ExportButtons
					report={REPORT.ITEM_PRICES}
					total={data.prices.total}
					ownerId={data.item.id}
				/>
				<FilterMenu
					fields={[priceSearch]}
					prefix={ITEM_DETAIL_LIST.PRICE}
					label="Filter perusahaan"
				>
					<FilterSearch label="Nama perusahaan atau IHC" name={priceSearch} />
				</FilterMenu>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			{#if data.prices.total === 0}
				<p class="text-sm text-muted-foreground">
					{page.url.searchParams.get(priceSearch)
						? 'Tidak ada perusahaan yang cocok.'
						: 'Belum ada IHC aktif.'}
				</p>
			{:else}
				<ListTable
					total={data.prices.total}
					paging={data.prices.paging}
					prefix={ITEM_DETAIL_LIST.PRICE}
				>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								sort={data.prices.paging.sort}
								prefix={ITEM_DETAIL_LIST.PRICE}
							/>
							<Table.Head>Perusahaan</Table.Head>
							<Table.Head>Harga per {data.item.baseUnitName}</Table.Head>
							<Table.Head>Terakhir diubah</Table.Head>
							<Table.Head>Aksi</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.prices.prices as price, index (price.companyId)}
							{@const formId = `harga-${price.companyId}`}
							<Table.Row>
								<Table.Cell>{rowNumber(index, data.prices.total, data.prices.paging)}</Table.Cell>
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
						{/each}
					</Table.Body>
				</ListTable>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
