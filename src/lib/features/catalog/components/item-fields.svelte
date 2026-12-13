<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperForm } from 'sveltekit-superforms';
	import InfoTip from '#lib/components/shared/info-tip.svelte';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import {
		BATCH_HELP,
		ITEM_TYPE,
		ITEM_TYPE_LABEL,
		ITEM_TYPES,
		type ItemType
	} from '../constants.ts';
	import type { ItemInput } from '../schema.ts';

	type Props = {
		form: SuperForm<ItemInput>;
		units: { id: number; name: string }[];
		// Satuan dasar dan wajib batch terkunci setelah item punya transaksi (D-47, D-48).
		locked?: { baseUnitName: string };
	};

	let { form, units, locked }: Props = $props();
	// Instance superForm dibuat sekali oleh halaman dan tidak pernah diganti.
	const { form: formData } = untrack(() => form);

	const isMedication = $derived($formData.itemType === ITEM_TYPE.MEDICATION);
	const baseUnitLabel = $derived(
		units.find((unit) => unit.id === $formData.baseUnitId)?.name ?? 'Pilih satuan dasar'
	);
</script>

<Form.Field {form} name="itemType">
	<Form.Control>
		{#snippet children({ props })}
			<Form.Label>Jenis</Form.Label>
			<Select.Root
				type="single"
				name={props.name}
				value={$formData.itemType}
				onValueChange={(value) => ($formData.itemType = value as ItemType)}
			>
				<Select.Trigger {...props} class="w-full">
					{ITEM_TYPE_LABEL[$formData.itemType]}
				</Select.Trigger>
				<Select.Content>
					{#each ITEM_TYPES as type (type)}
						<Select.Item value={type} label={ITEM_TYPE_LABEL[type]} />
					{/each}
				</Select.Content>
			</Select.Root>
		{/snippet}
	</Form.Control>
	<Form.FieldErrors />
</Form.Field>

<div class="grid gap-4 sm:grid-cols-3">
	<Form.Field {form} name="code">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Kode</Form.Label>
				<Input {...props} bind:value={$formData.code} class="uppercase" />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<div class="sm:col-span-2">
		<Form.Field {form} name="name">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Nama</Form.Label>
					<Input {...props} bind:value={$formData.name} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>
</div>

{#if isMedication}
	<div class="grid gap-4 sm:grid-cols-3">
		<Form.Field {form} name="genericName">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Nama generik</Form.Label>
					<Input {...props} bind:value={$formData.genericName} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="dosageForm">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Bentuk sediaan</Form.Label>
					<Input {...props} bind:value={$formData.dosageForm} placeholder="Tablet, sirup" />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="strength">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Kekuatan</Form.Label>
					<Input {...props} bind:value={$formData.strength} placeholder="500 mg" />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>
{:else}
	<Form.Field {form} name="category">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Kategori</Form.Label>
				<Input {...props} bind:value={$formData.category} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
{/if}

{#if locked}
	<!-- Nilai terkunci tetap dikirim supaya validasi lolos; server menolak jika diubah. -->
	<input type="hidden" name="baseUnitId" value={$formData.baseUnitId} />
	{#if $formData.requiresBatch}
		<input type="hidden" name="requiresBatch" value="on" />
	{/if}
	<div class="space-y-1 rounded-md border p-3 text-sm">
		<p>Satuan dasar: <span class="font-medium">{locked.baseUnitName}</span></p>
		<p class="flex items-center gap-1">
			Catat batch: <span class="font-medium">{$formData.requiresBatch ? 'Ya' : 'Tidak'}</span>
			<InfoTip label="batch" text={BATCH_HELP} />
		</p>
		<p class="text-muted-foreground">Tidak bisa diubah karena item sudah punya transaksi stok.</p>
	</div>
{:else}
	<Form.Field {form} name="baseUnitId">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Satuan dasar</Form.Label>
				<Select.Root
					type="single"
					name={props.name}
					value={$formData.baseUnitId ? String($formData.baseUnitId) : ''}
					onValueChange={(value) => ($formData.baseUnitId = Number(value))}
				>
					<Select.Trigger {...props} class="w-full">{baseUnitLabel}</Select.Trigger>
					<Select.Content>
						{#each units as unit (unit.id)}
							<Select.Item value={String(unit.id)} label={unit.name} />
						{:else}
							<p class="p-2 text-sm text-muted-foreground">Belum ada satuan aktif.</p>
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Form.Control>
		<Form.Description>
			Satuan terkecil yang diserahkan. Stok dan ledger dicatat dalam satuan ini.
		</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="requiresBatch">
		<Form.Control>
			{#snippet children({ props })}
				<div class="flex items-center gap-2">
					<Checkbox {...props} bind:checked={$formData.requiresBatch} />
					<Form.Label>Catat batch dan tanggal kedaluwarsa</Form.Label>
					<InfoTip label="batch" text={BATCH_HELP} />
				</div>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
{/if}
