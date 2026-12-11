<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { itemUnitSchema, type ItemUnitInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<ItemUnitInput>;
		// Satuan yang belum dipakai item ini.
		units: { id: number; name: string }[];
		baseUnitName: string;
		onDone: () => void;
	};

	let { data, units, baseUnitName, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(itemUnitSchema),
			confirm: { title: 'Tambah satuan konversi ini?', label: 'Tambah' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;

	const unitLabel = $derived(
		units.find((unit) => unit.id === $formData.unitId)?.name ?? 'Pilih satuan'
	);
</script>

<form method="POST" action="?/tambahSatuan" class="space-y-4" use:enhance>
	<div class="grid gap-4 sm:grid-cols-2">
		<Form.Field {form} name="unitId">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Satuan</Form.Label>
					<Select.Root
						type="single"
						name={props.name}
						value={$formData.unitId ? String($formData.unitId) : ''}
						onValueChange={(value) => ($formData.unitId = Number(value))}
					>
						<Select.Trigger {...props} class="w-full">{unitLabel}</Select.Trigger>
						<Select.Content>
							{#each units as unit (unit.id)}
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
		<Form.Field {form} name="factor">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Isi ({baseUnitName})</Form.Label>
					<Input {...props} type="number" min="2" bind:value={$formData.factor} />
				{/snippet}
			</Form.Control>
			<Form.Description>Contoh: 1 box = 100 {baseUnitName}.</Form.Description>
			<Form.FieldErrors />
		</Form.Field>
	</div>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
