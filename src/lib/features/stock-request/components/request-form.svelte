<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import ItemPicker from '#lib/features/catalog/components/item-picker.svelte';
	import { formatNumber } from '#lib/format.ts';
	import { stockRequestSchema, type StockRequestInput } from '../schema.ts';

	type Line = StockRequestInput['lines'][number];
	type ItemOption = {
		id: number;
		code: string;
		name: string;
		baseUnitName: string;
		units: { id: number; name: string; factor: number }[];
	};

	type Props = {
		data: SuperValidated<StockRequestInput>;
		locations: { id: number; name: string }[];
		items: ItemOption[];
	};

	let { data, locations, items }: Props = $props();

	// Baris dinamis dikirim sebagai JSON, jadi form ini butuh JavaScript.
	const form = superForm(
		untrack(() => data),
		{ dataType: 'json', validators: zod4Client(stockRequestSchema) }
	);
	const { form: formData, errors, enhance, message, submitting } = form;

	const itemById = $derived(new Map(items.map((item) => [item.id, item])));
	const locationLabel = $derived(
		locations.find((location) => location.id === $formData.locationId)?.name ?? 'Pilih klinik'
	);

	const numberOf = (event: Event) => (event.currentTarget as HTMLInputElement).valueAsNumber;

	function unitText(item: ItemOption, unit: { name: string; factor: number }) {
		return unit.factor === 1 ? unit.name : `${unit.name} (${unit.factor} ${item.baseUnitName})`;
	}

	function unitOf(line: Line) {
		return itemById.get(line.itemId)?.units.find((unit) => unit.id === line.itemUnitId);
	}

	// Baris selalu diganti lewat store supaya perubahan terdeteksi dan tervalidasi.
	function updateLine(index: number, patch: Partial<Line>) {
		$formData.lines = $formData.lines.map((line, position) =>
			position === index ? { ...line, ...patch } : line
		);
	}

	function selectItem(index: number, itemId: number) {
		const baseUnit = itemById.get(itemId)?.units.find((unit) => unit.factor === 1);
		updateLine(index, { itemId, itemUnitId: baseUnit?.id ?? 0 });
	}
</script>

<form method="POST" class="space-y-6" use:enhance>
	{#if $message}
		<Alert.Root variant="destructive">
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2">
		<div class="space-y-2">
			<Label for="location">Klinik</Label>
			<Select.Root
				type="single"
				value={$formData.locationId ? String($formData.locationId) : ''}
				onValueChange={(value: string) => ($formData.locationId = Number(value))}
				disabled={locations.length === 1}
			>
				<Select.Trigger id="location" class="w-full">{locationLabel}</Select.Trigger>
				<Select.Content>
					{#each locations as location (location.id)}
						<Select.Item value={String(location.id)} label={location.name} />
					{/each}
				</Select.Content>
			</Select.Root>
			{#if $errors.locationId}<p class="text-sm text-destructive">{$errors.locationId[0]}</p>{/if}
		</div>
		<div class="space-y-2">
			<Label for="note">Catatan (opsional)</Label>
			<Input id="note" bind:value={$formData.note} />
		</div>
	</div>

	<div class="space-y-3">
		<h2 class="font-medium">Item diminta</h2>
		{#if $errors.lines?._errors}
			<p class="text-sm text-destructive">{$errors.lines._errors[0]}</p>
		{/if}

		{#each $formData.lines as line, index (index)}
			{@const item = itemById.get(line.itemId)}
			{@const unit = unitOf(line)}
			{@const lineErrors = $errors.lines?.[index]}
			<div class="grid items-start gap-3 rounded-lg border p-3 md:grid-cols-12">
				<div class="space-y-1 md:col-span-5">
					<Label for="line-{index}-item">Item</Label>
					<ItemPicker
						id="line-{index}-item"
						{items}
						value={line.itemId}
						onSelect={(option: { id: number }) => selectItem(index, option.id)}
					/>
					{#if lineErrors?.itemId}
						<p class="text-sm text-destructive">{lineErrors.itemId[0]}</p>
					{/if}
				</div>
				<div class="space-y-1 md:col-span-2">
					<Label for="line-{index}-qty">Jumlah</Label>
					<Input
						id="line-{index}-qty"
						type="number"
						min="1"
						value={line.qty}
						oninput={(event: Event) => updateLine(index, { qty: numberOf(event) })}
					/>
					{#if lineErrors?.qty}<p class="text-sm text-destructive">{lineErrors.qty[0]}</p>{/if}
				</div>
				<div class="space-y-1 md:col-span-3">
					<Label for="line-{index}-unit">Satuan</Label>
					<Select.Root
						type="single"
						value={line.itemUnitId ? String(line.itemUnitId) : ''}
						onValueChange={(value: string) => updateLine(index, { itemUnitId: Number(value) })}
						disabled={!item}
					>
						<Select.Trigger id="line-{index}-unit" class="w-full">
							{item && unit ? unitText(item, unit) : 'Pilih satuan'}
						</Select.Trigger>
						<Select.Content>
							{#each item?.units ?? [] as option (option.id)}
								<Select.Item
									value={String(option.id)}
									label={item ? unitText(item, option) : option.name}
								/>
							{/each}
						</Select.Content>
					</Select.Root>
					{#if item && unit && Number.isInteger(line.qty) && unit.factor !== 1}
						<p class="text-xs text-muted-foreground">
							= {formatNumber(line.qty * unit.factor)}
							{item.baseUnitName}
						</p>
					{/if}
				</div>
				<div class="flex items-end md:col-span-2 md:h-full">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onclick={() =>
							($formData.lines = $formData.lines.filter((_, position) => position !== index))}
						disabled={$formData.lines.length === 1}
					>
						<Trash2Icon />
						Hapus
					</Button>
				</div>
			</div>
		{/each}

		<Button
			type="button"
			variant="outline"
			onclick={() => ($formData.lines = [...$formData.lines, { itemId: 0, itemUnitId: 0, qty: 1 }])}
		>
			<PlusIcon />
			Tambah item
		</Button>
	</div>

	<Button type="submit" disabled={$submitting}>
		{$submitting ? 'Mengirim...' : 'Ajukan permintaan'}
	</Button>
</form>
