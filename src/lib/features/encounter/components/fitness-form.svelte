<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { toast } from 'svelte-sonner';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { WORK_STATUS, WORK_STATUS_LABEL, type WorkStatus } from '../fitness.ts';
	import { fitnessSchema, type FitnessInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<FitnessInput>;
		current: WorkStatus;
		onDone: () => void;
	};

	let { data, current, onDone }: Props = $props();

	const form = superForm(
		untrack(() => data),
		{
			validators: zod4Client(fitnessSchema),
			resetForm: false,
			onUpdated: ({ form: result }) => {
				if (!result.valid || !result.posted) return;
				toast.success(result.message);
				onDone();
			}
		}
	);
	const { form: formData, enhance, message, submitting } = form;

	const choices = $derived(Object.values(WORK_STATUS).filter((status) => status !== current));
</script>

<form method="POST" action="?/kelayakan" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}
	<p class="text-sm">
		Status sekarang: <span class="font-medium">{WORK_STATUS_LABEL[current]}</span>
	</p>
	<Form.Field {form} name="statusAfter">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Status baru</Form.Label>
				<Select.Root
					type="single"
					name={props.name}
					value={$formData.statusAfter}
					onValueChange={(value: string) => ($formData.statusAfter = value as WorkStatus)}
				>
					<Select.Trigger {...props} class="w-full">
						{$formData.statusAfter ? WORK_STATUS_LABEL[$formData.statusAfter] : 'Pilih status'}
					</Select.Trigger>
					<Select.Content>
						{#each choices as status (status)}
							<Select.Item value={status} label={WORK_STATUS_LABEL[status]} />
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="reason">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Alasan klinis</Form.Label>
				<Textarea {...props} bind:value={$formData.reason} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan status'}</Form.Button>
</form>
