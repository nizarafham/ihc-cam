<script lang="ts">
	import { enhance as kitEnhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import SaveIcon from '@lucide/svelte/icons/save';
	import { untrack } from 'svelte';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ToggleLabel from '#lib/components/shared/toggle-label.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ItemFields from '#lib/features/catalog/components/item-fields.svelte';
	import { itemSchema, itemUnitSchema } from '#lib/features/catalog/schema.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data, form: actionData }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const itemForm = superForm(
		untrack(() => data.itemForm),
		{ validators: zod4Client(itemSchema), resetForm: false }
	);
	const unitForm = superForm(
		untrack(() => data.unitForm),
		{ validators: zod4Client(itemUnitSchema), resetForm: true }
	);
	const { enhance: itemEnhance, message: itemMessage, submitting: itemSubmitting } = itemForm;
	const {
		form: unitData,
		enhance: unitEnhance,
		message: unitMessage,
		submitting: unitSubmitting
	} = unitForm;

	let unitSort = $state.raw(DEFAULT_SORT);
	let minimumSort = $state.raw(DEFAULT_SORT);
	const unitRows = $derived(numberRows(data.itemUnits, unitSort));
	const minimumRows = $derived(numberRows(data.minimums, minimumSort));

	const activeUnitIds = $derived(
		new Set(data.itemUnits.filter((row) => row.isActive).map((row) => row.unitId))
	);
	const addableUnits = $derived(data.units.filter((unit) => !activeUnitIds.has(unit.id)));
	const unitLabel = $derived(
		data.units.find((unit) => unit.id === $unitData.unitId)?.name ?? 'Pilih satuan'
	);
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
		<Badge variant={data.item.isActive ? 'outline' : 'destructive'}>
			{data.item.isActive ? 'Aktif' : 'Nonaktif'}
		</Badge>
		<form method="POST" action="?/ubahStatus" use:kitEnhance>
			<input type="hidden" name="isActive" value={String(!data.item.isActive)} />
			<Button type="submit" variant="outline" size="sm">
				<ToggleLabel isActive={data.item.isActive} />
			</Button>
		</form>
	</PageHeader>

	{#if actionData?.notice}
		<Alert.Root>
			<Alert.Description>{actionData.notice}</Alert.Description>
		</Alert.Root>
	{/if}

	<Card.Root>
		<Card.Header>
			<Card.Title>Data item</Card.Title>
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/simpan" class="space-y-4" use:itemEnhance>
				{#if $itemMessage}
					<Alert.Root>
						<Alert.Description>{$itemMessage}</Alert.Description>
					</Alert.Root>
				{/if}
				<ItemFields
					form={itemForm}
					units={data.units}
					locked={data.hasTransactions ? { baseUnitName: data.item.baseUnitName } : undefined}
				/>
				<Form.Button disabled={$itemSubmitting}>
					{$itemSubmitting ? 'Menyimpan...' : 'Simpan'}
				</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Satuan dan konversi</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-6">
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
								<Badge variant={row.isActive ? 'outline' : 'secondary'}>
									{row.isActive ? 'Aktif' : 'Nonaktif'}
								</Badge>
							</Table.Cell>
							<Table.Cell>
								{#if row.isActive && row.factor !== 1}
									<form method="POST" action="?/nonaktifkanSatuan" use:kitEnhance>
										<input type="hidden" name="itemUnitId" value={row.id} />
										<Button type="submit" variant="outline" size="sm">
											<PowerOffIcon />
											Nonaktifkan
										</Button>
									</form>
								{/if}
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>

			<form method="POST" action="?/tambahSatuan" class="space-y-4" use:unitEnhance>
				<h2 class="font-medium">Tambah satuan konversi</h2>
				{#if $unitMessage}
					<Alert.Root>
						<Alert.Description>{$unitMessage}</Alert.Description>
					</Alert.Root>
				{/if}
				<div class="grid gap-4 sm:grid-cols-2">
					<Form.Field form={unitForm} name="unitId">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Satuan</Form.Label>
								<Select.Root
									type="single"
									name={props.name}
									value={$unitData.unitId ? String($unitData.unitId) : ''}
									onValueChange={(value) => ($unitData.unitId = Number(value))}
								>
									<Select.Trigger {...props} class="w-full">{unitLabel}</Select.Trigger>
									<Select.Content>
										{#each addableUnits as unit (unit.id)}
											<Select.Item value={String(unit.id)} label={unit.name} />
										{:else}
											<p class="p-2 text-sm text-muted-foreground">Semua satuan sudah dipakai.</p>
										{/each}
									</Select.Content>
								</Select.Root>
							{/snippet}
						</Form.Control>
						<Form.FieldErrors />
					</Form.Field>
					<Form.Field form={unitForm} name="factor">
						<Form.Control>
							{#snippet children({ props })}
								<Form.Label>Isi ({data.item.baseUnitName})</Form.Label>
								<Input {...props} type="number" min="2" bind:value={$unitData.factor} />
							{/snippet}
						</Form.Control>
						<Form.Description>Contoh: 1 box = 100 {data.item.baseUnitName}.</Form.Description>
						<Form.FieldErrors />
					</Form.Field>
				</div>
				<Form.Button disabled={$unitSubmitting}>
					<PlusIcon />
					{$unitSubmitting ? 'Menyimpan...' : 'Tambah satuan'}
				</Form.Button>
			</form>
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
								<form
									id={formId}
									method="POST"
									action="?/stokMinimum"
									use:kitEnhance={() =>
										({ update }) =>
											update({ reset: false })}
								>
									<input type="hidden" name="locationId" value={location.id} />
									<Button type="submit" variant="outline" size="sm">
										<SaveIcon />
										Simpan
									</Button>
								</form>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>
</div>
