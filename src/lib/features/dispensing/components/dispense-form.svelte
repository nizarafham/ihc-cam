<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import ItemPicker from '#lib/features/catalog/components/item-picker.svelte';
	import { formatNumber } from '#lib/format.ts';
	import { dispenseSchema, type DispenseInput } from '../schema.ts';

	type Item = {
		id: number;
		code: string;
		name: string;
		baseUnitName: string;
		// Sisa di klinik dalam satuan dasar.
		available: number;
		units: { id: number; name: string; factor: number }[];
	};

	type Props = {
		data: SuperValidated<DispenseInput>;
		items: Item[];
		// Peringatan alergi yang dibaca lagi sebelum obat diberikan (D-84).
		warning: string | null;
	};

	let { data, items, warning }: Props = $props();

	// 'never': form lain di halaman ini tidak boleh menimpa isian yang belum disimpan.
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(dispenseSchema),
			applyAction: 'never',
			confirm: () => ({
				title: 'Berikan obat ini?',
				description: [warning, 'Stok IHC langsung berkurang.'].filter(Boolean).join(' '),
				label: 'Berikan obat'
			})
		}
	);
	const { form: formData, enhance, submitting } = form;

	const item = $derived(items.find((option) => option.id === $formData.itemId));
	const unit = $derived(item?.units.find((option) => option.id === $formData.itemUnitId));

	function unitText(option: Item['units'][number]) {
		if (!item || option.factor === 1) return option.name;
		return `${option.name} (${option.factor} ${item.baseUnitName})`;
	}

	function selectItem(selected: { id: number }) {
		const units = items.find((option) => option.id === selected.id)?.units ?? [];
		$formData.itemId = selected.id;
		$formData.itemUnitId = (units.find((option) => option.factor === 1) ?? units[0])?.id ?? 0;
	}
</script>

<form method="POST" action="?/beriObat" class="space-y-4" use:enhance>
	<input type="hidden" name="itemId" value={$formData.itemId} />

	<div class="grid gap-4 sm:grid-cols-4">
		<Form.Field {form} name="itemId" class="sm:col-span-2">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Obat atau BHP</Form.Label>
					<ItemPicker
						id={props.id}
						{items}
						value={$formData.itemId}
						placeholder="Pilih obat atau BHP"
						onSelect={selectItem}
					/>
				{/snippet}
			</Form.Control>
			{#if item}
				<Form.Description>
					Sisa di IHC {formatNumber(item.available)}
					{item.baseUnitName}
				</Form.Description>
			{/if}
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="qty">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Jumlah</Form.Label>
					<Input {...props} type="number" min="1" bind:value={$formData.qty} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="itemUnitId">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Satuan</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.itemUnitId ? String($formData.itemUnitId) : ''}
						onValueChange={(value: string) => ($formData.itemUnitId = Number(value))}
					>
						<Select.Trigger {...props} class="w-full">
							{unit ? unitText(unit) : 'Pilih satuan'}
						</Select.Trigger>
						<Select.Content>
							{#each item?.units ?? [] as option (option.id)}
								<Select.Item value={String(option.id)} label={unitText(option)} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>

	<Form.Field {form} name="instructions">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Aturan pakai</Form.Label>
				<Input
					{...props}
					bind:value={$formData.instructions}
					placeholder="Contoh: 3x1 sesudah makan"
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>

	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Beri obat'}
	</Form.Button>
</form>
