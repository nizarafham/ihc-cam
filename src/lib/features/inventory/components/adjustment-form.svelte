<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatCalendarDate, formatNumber } from '#lib/format.ts';
	import {
		LEDGER_TXN_LABEL,
		LEDGER_TXN_TYPE,
		MANUAL_TXN_TYPES,
		type ManualTxnType
	} from '../constants.ts';
	import { ADJUSTMENT_DIRECTION, adjustmentSchema, type AdjustmentInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<AdjustmentInput>;
		item: {
			requiresBatch: boolean;
			baseUnitName: string;
			units: { id: number; name: string; factor: number }[];
		};
		batches: { batchId: number; batchNumber: string; expiresOn: string | null; qty: number }[];
	};

	let { data, item, batches }: Props = $props();

	// Komponen dibuat ulang ({#key}) saat lokasi atau item berganti, jadi cukup nilai awal.
	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(adjustmentSchema),
			resetForm: true,
			confirm: {
				title: 'Catat pergerakan stok ini?',
				description: 'Stok langsung berubah.',
				label: 'Catat'
			}
		}
	);
	const { form: formData, enhance, submitting } = form;

	const DIRECTION_LABEL = { IN: 'Tambah stok', OUT: 'Kurangi stok' } as const;

	const isIncoming = $derived($formData.direction === ADJUSTMENT_DIRECTION.IN);
	const unitLabel = $derived.by(() => {
		const unit = item.units.find((option) => option.id === $formData.itemUnitId);
		return unit ? unitText(unit) : 'Pilih satuan';
	});
	const batchLabel = $derived.by(() => {
		const batch = batches.find((option) => option.batchId === $formData.batchId);
		return batch ? batchText(batch) : 'Pilih batch';
	});

	function unitText(unit: { name: string; factor: number }) {
		return unit.factor === 1 ? unit.name : `${unit.name} (${unit.factor} ${item.baseUnitName})`;
	}

	function batchText(batch: Props['batches'][number]) {
		const expiry = batch.expiresOn ? formatCalendarDate(batch.expiresOn) : '-';
		return `${batch.batchNumber} · ED ${expiry} · sisa ${formatNumber(batch.qty)}`;
	}

	function setTxnType(value: string) {
		$formData.txnType = value as ManualTxnType;
		// Stok awal selalu menambah stok.
		if (value === LEDGER_TXN_TYPE.OPENING_BALANCE) $formData.direction = ADJUSTMENT_DIRECTION.IN;
	}
</script>

<form method="POST" class="space-y-4" use:enhance>
	<input type="hidden" name="locationId" value={$formData.locationId} />
	<input type="hidden" name="itemId" value={$formData.itemId} />

	<div class="grid gap-4 sm:grid-cols-2">
		<Form.Field {form} name="txnType">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Jenis</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.txnType}
						onValueChange={setTxnType}
					>
						<Select.Trigger {...props} class="w-full">
							{LEDGER_TXN_LABEL[$formData.txnType]}
						</Select.Trigger>
						<Select.Content>
							{#each MANUAL_TXN_TYPES as type (type)}
								<Select.Item value={type} label={LEDGER_TXN_LABEL[type]} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>

		<Form.Field {form} name="direction">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Arah</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.direction}
						disabled={$formData.txnType === LEDGER_TXN_TYPE.OPENING_BALANCE}
						onValueChange={(value) => ($formData.direction = value as AdjustmentInput['direction'])}
					>
						<Select.Trigger {...props} class="w-full">
							{DIRECTION_LABEL[$formData.direction]}
						</Select.Trigger>
						<Select.Content>
							<Select.Item value={ADJUSTMENT_DIRECTION.IN} label={DIRECTION_LABEL.IN} />
							<Select.Item value={ADJUSTMENT_DIRECTION.OUT} label={DIRECTION_LABEL.OUT} />
						</Select.Content>
					</Select.Root>
					{#if $formData.txnType === LEDGER_TXN_TYPE.OPENING_BALANCE}
						<input type="hidden" name={props.name} value={ADJUSTMENT_DIRECTION.IN} />
					{/if}
				{/snippet}
			</Form.Control>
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
						onValueChange={(value) => ($formData.itemUnitId = Number(value))}
					>
						<Select.Trigger {...props} class="w-full">{unitLabel}</Select.Trigger>
						<Select.Content>
							{#each item.units as unit (unit.id)}
								<Select.Item value={String(unit.id)} label={unitText(unit)} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>

		{#if item.requiresBatch && isIncoming}
			<Form.Field {form} name="batchNumber">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Nomor batch (opsional)</Form.Label>
						<Input {...props} bind:value={$formData.batchNumber} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
			<Form.Field {form} name="expiresOn">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Kedaluwarsa (opsional)</Form.Label>
						<Input {...props} type="date" bind:value={$formData.expiresOn} />
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{:else if item.requiresBatch}
			<Form.Field {form} name="batchId" class="sm:col-span-2">
				<Form.Control>
					{#snippet children({ props })}
						<Form.Label>Batch yang dikurangi</Form.Label>
						<Select.Root
							type="single"
							name={props.name}
							value={$formData.batchId ? String($formData.batchId) : ''}
							onValueChange={(value) => ($formData.batchId = Number(value))}
						>
							<Select.Trigger {...props} class="w-full">{batchLabel}</Select.Trigger>
							<Select.Content>
								{#each batches as batch (batch.batchId)}
									<Select.Item value={String(batch.batchId)} label={batchText(batch)} />
								{:else}
									<p class="p-2 text-sm text-muted-foreground">Tidak ada stok di lokasi ini.</p>
								{/each}
							</Select.Content>
						</Select.Root>
					{/snippet}
				</Form.Control>
				<Form.FieldErrors />
			</Form.Field>
		{/if}
	</div>

	<Form.Field {form} name="reason">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Alasan</Form.Label>
				<Textarea
					{...props}
					bind:value={$formData.reason}
					placeholder="Contoh: stok awal sistem, barang rusak, selisih hitung"
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>

	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Catat'}</Form.Button>
</form>
