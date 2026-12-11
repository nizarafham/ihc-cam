<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { toast } from 'svelte-sonner';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { OUTCOME, OUTCOME_LABEL, type Outcome } from '../constants.ts';
	import { finishSchema, type FinishInput } from '../schema.ts';

	type Props = { data: SuperValidated<FinishInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = superForm(
		untrack(() => data),
		{
			validators: zod4Client(finishSchema),
			resetForm: false,
			onUpdated: ({ form: result }) => {
				if (!result.valid || !result.posted) return;
				toast.success(result.message);
				onDone();
			}
		}
	);
	const { form: formData, enhance, message, submitting } = form;

	const OUTCOMES = [OUTCOME.DISCHARGED, OUTCOME.REFERRED, OUTCOME.CONTROL];
</script>

<form method="POST" action="?/selesai" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}

	<Form.Field {form} name="outcome">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Hasil kunjungan</Form.Label>
				<Select.Root
					type="single"
					name={props.name}
					value={$formData.outcome}
					onValueChange={(value: string) => ($formData.outcome = value as Outcome)}
				>
					<Select.Trigger {...props} class="w-full">
						{$formData.outcome ? OUTCOME_LABEL[$formData.outcome] : 'Pilih hasil'}
					</Select.Trigger>
					<Select.Content>
						{#each OUTCOMES as outcome (outcome)}
							<Select.Item value={outcome} label={OUTCOME_LABEL[outcome]} />
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>

	{#if $formData.outcome === OUTCOME.CONTROL}
		<Form.Field {form} name="dueOn">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Tanggal kontrol</Form.Label>
					<Input {...props} type="date" bind:value={$formData.dueOn} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	{/if}

	<Form.Field {form} name="closingNote">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Catatan penutup</Form.Label>
				<Textarea {...props} bind:value={$formData.closingNote} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>

	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Selesai dan kunci'}
	</Form.Button>
</form>
