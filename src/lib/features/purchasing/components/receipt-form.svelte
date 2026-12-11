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
	import { formatRupiah } from '#lib/format.ts';
	import { toCents } from '#lib/money.ts';
	import { receiptSchema, type ReceiptInput, type ReceiptLineInput } from '../schema.ts';

	type ItemOption = {
		id: number;
		code: string;
		name: string;
		requiresBatch: boolean;
		baseUnitName: string;
		units: { id: number; name: string; factor: number }[];
	};

	type Props = {
		data: SuperValidated<ReceiptInput>;
		suppliers: { id: number; name: string }[];
		items: ItemOption[];
	};

	let { data, suppliers, items }: Props = $props();

	// Baris dinamis dikirim sebagai JSON, jadi form ini butuh JavaScript.
	const form = superForm(
		untrack(() => data),
		{ dataType: 'json', validators: zod4Client(receiptSchema) }
	);
	const { form: formData, errors, enhance, message, submitting } = form;

	const itemById = $derived(new Map(items.map((item) => [item.id, item])));
	const supplierLabel = $derived(
		suppliers.find((supplier) => supplier.id === $formData.supplierId)?.name ?? 'Pilih pemasok'
	);
	const totalCents = $derived($formData.lines.reduce((sum, line) => sum + lineTotal(line), 0));

	function emptyLine(): ReceiptLineInput {
		return { itemId: 0, itemUnitId: 0, qty: 1, batchNumber: '', expiresOn: '', unitPrice: 0 };
	}

	function lineTotal(line: ReceiptLineInput): number {
		const price = Number.isFinite(line.unitPrice) && line.unitPrice >= 0 ? line.unitPrice : 0;
		const qty = Number.isInteger(line.qty) && line.qty > 0 ? line.qty : 0;
		return toCents(price) * qty;
	}

	function unitText(item: ItemOption, unit: { name: string; factor: number }) {
		return unit.factor === 1 ? unit.name : `${unit.name} (${unit.factor} ${item.baseUnitName})`;
	}

	function unitLabel(line: ReceiptLineInput) {
		const item = itemById.get(line.itemId);
		const unit = item?.units.find((option) => option.id === line.itemUnitId);
		return item && unit ? unitText(item, unit) : 'Pilih satuan';
	}

	const numberOf = (event: Event) => (event.currentTarget as HTMLInputElement).valueAsNumber;
	const textOf = (event: Event) => (event.currentTarget as HTMLInputElement).value;

	// Baris selalu diganti lewat store supaya perubahan terdeteksi dan tervalidasi.
	function updateLine(index: number, patch: Partial<ReceiptLineInput>) {
		$formData.lines = $formData.lines.map((line, position) =>
			position === index ? { ...line, ...patch } : line
		);
	}

	// Ganti item: satuan kembali ke satuan dasar, batch dikosongkan.
	function selectItem(index: number, itemId: number) {
		const baseUnit = itemById.get(itemId)?.units.find((unit) => unit.factor === 1);
		updateLine(index, { itemId, itemUnitId: baseUnit?.id ?? 0, batchNumber: '', expiresOn: '' });
	}

	function addLine() {
		$formData.lines = [...$formData.lines, emptyLine()];
	}

	function removeLine(index: number) {
		$formData.lines = $formData.lines.filter((_, position) => position !== index);
	}
</script>

<form method="POST" class="space-y-6" use:enhance>
	{#if $message}
		<Alert.Root variant="destructive">
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}

	<div class="grid gap-4 sm:grid-cols-3">
		<div class="space-y-2">
			<Label for="supplier">Pemasok</Label>
			<Select.Root
				type="single"
				value={$formData.supplierId ? String($formData.supplierId) : ''}
				onValueChange={(value: string) => ($formData.supplierId = Number(value))}
			>
				<Select.Trigger
					id="supplier"
					class="w-full"
					aria-invalid={$errors.supplierId ? true : undefined}
				>
					{supplierLabel}
				</Select.Trigger>
				<Select.Content>
					{#each suppliers as supplier (supplier.id)}
						<Select.Item value={String(supplier.id)} label={supplier.name} />
					{/each}
				</Select.Content>
			</Select.Root>
			{#if $errors.supplierId}<p class="text-sm text-destructive">{$errors.supplierId[0]}</p>{/if}
		</div>
		<div class="space-y-2">
			<Label for="invoice">Nomor faktur pemasok</Label>
			<Input
				id="invoice"
				bind:value={$formData.invoiceNumber}
				aria-invalid={$errors.invoiceNumber ? true : undefined}
			/>
			{#if $errors.invoiceNumber}
				<p class="text-sm text-destructive">{$errors.invoiceNumber[0]}</p>
			{/if}
		</div>
		<div class="space-y-2">
			<Label for="received-on">Tanggal terima</Label>
			<Input
				id="received-on"
				type="date"
				bind:value={$formData.receivedOn}
				aria-invalid={$errors.receivedOn ? true : undefined}
			/>
			{#if $errors.receivedOn}<p class="text-sm text-destructive">{$errors.receivedOn[0]}</p>{/if}
		</div>
		<div class="space-y-2 sm:col-span-3">
			<Label for="note">Catatan (opsional)</Label>
			<Input id="note" bind:value={$formData.note} />
		</div>
	</div>

	<div class="space-y-3">
		<h2 class="font-medium">Barang diterima</h2>
		{#if $errors.lines?._errors}
			<p class="text-sm text-destructive">{$errors.lines._errors[0]}</p>
		{/if}

		{#each $formData.lines as line, index (index)}
			{@const item = itemById.get(line.itemId)}
			{@const lineErrors = $errors.lines?.[index]}
			<div class="grid gap-3 rounded-lg border p-3 md:grid-cols-12">
				<div class="space-y-1 md:col-span-4">
					<Label for="line-{index}-item">Item</Label>
					<ItemPicker
						id="line-{index}-item"
						{items}
						value={line.itemId}
						onSelect={(option: { id: number }) => selectItem(index, option.id)}
					/>
					{#if lineErrors?.itemId}<p class="text-sm text-destructive">
							{lineErrors.itemId[0]}
						</p>{/if}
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
						<Select.Trigger id="line-{index}-unit" class="w-full">{unitLabel(line)}</Select.Trigger>
						<Select.Content>
							{#each item?.units ?? [] as unit (unit.id)}
								<Select.Item
									value={String(unit.id)}
									label={item ? unitText(item, unit) : unit.name}
								/>
							{/each}
						</Select.Content>
					</Select.Root>
					{#if lineErrors?.itemUnitId}
						<p class="text-sm text-destructive">{lineErrors.itemUnitId[0]}</p>
					{/if}
				</div>
				<div class="space-y-1 md:col-span-3">
					<Label for="line-{index}-price">Harga beli per satuan</Label>
					<Input
						id="line-{index}-price"
						type="number"
						min="0"
						step="0.01"
						value={line.unitPrice}
						oninput={(event: Event) => updateLine(index, { unitPrice: numberOf(event) })}
					/>
					{#if lineErrors?.unitPrice}
						<p class="text-sm text-destructive">{lineErrors.unitPrice[0]}</p>
					{/if}
				</div>
				{#if item?.requiresBatch}
					<div class="space-y-1 md:col-span-4">
						<Label for="line-{index}-batch">Nomor batch</Label>
						<Input
							id="line-{index}-batch"
							value={line.batchNumber}
							oninput={(event: Event) => updateLine(index, { batchNumber: textOf(event) })}
						/>
					</div>
					<div class="space-y-1 md:col-span-3">
						<Label for="line-{index}-expiry">Tanggal kedaluwarsa</Label>
						<Input
							id="line-{index}-expiry"
							type="date"
							value={line.expiresOn}
							oninput={(event: Event) => updateLine(index, { expiresOn: textOf(event) })}
						/>
						{#if lineErrors?.expiresOn}
							<p class="text-sm text-destructive">{lineErrors.expiresOn[0]}</p>
						{/if}
					</div>
				{/if}
				<div class="flex items-end justify-between gap-2 md:col-span-12">
					<p class="text-sm text-muted-foreground">Subtotal {formatRupiah(lineTotal(line))}</p>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onclick={() => removeLine(index)}
						disabled={$formData.lines.length === 1}
					>
						<Trash2Icon />
						Hapus baris
					</Button>
				</div>
			</div>
		{/each}

		<Button type="button" variant="outline" onclick={addLine}>
			<PlusIcon />
			Tambah baris
		</Button>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
		<p class="font-medium">Total {formatRupiah(totalCents)}</p>
		<Button type="submit" disabled={$submitting}>
			{$submitting ? 'Menyimpan...' : 'Simpan penerimaan'}
		</Button>
	</div>
	<p class="text-sm text-muted-foreground">
		Penerimaan tidak bisa diubah setelah disimpan. Kesalahan dikoreksi lewat penyesuaian stok.
	</p>
</form>
