<script lang="ts">
	import { untrack } from 'svelte';
	import { superForm, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { toast } from 'svelte-sonner';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { sickLeaveSchema, type SickLeaveInput } from '../schema.ts';

	type Props = { data: SuperValidated<SickLeaveInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = superForm(
		untrack(() => data),
		{
			validators: zod4Client(sickLeaveSchema),
			resetForm: false,
			onUpdated: ({ form: result }) => {
				if (!result.valid || !result.posted) return;
				toast.success(result.message);
				onDone();
			}
		}
	);
	const { form: formData, enhance, message, submitting } = form;
</script>

<form method="POST" action="?/suratSakit" class="space-y-4" use:enhance>
	{#if $message}
		<Alert.Root>
			<Alert.Description>{$message}</Alert.Description>
		</Alert.Root>
	{/if}
	<div class="grid gap-4 sm:grid-cols-2">
		<Form.Field {form} name="restFrom">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Istirahat mulai</Form.Label>
					<Input {...props} type="date" bind:value={$formData.restFrom} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
		<Form.Field {form} name="restUntil">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Istirahat sampai</Form.Label>
					<Input {...props} type="date" bind:value={$formData.restUntil} />
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	</div>
	<Form.Field {form} name="note">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Keterangan</Form.Label>
				<Textarea {...props} bind:value={$formData.note} />
			{/snippet}
		</Form.Control>
		<Form.Description>Surat ini dibaca perusahaan. Jangan tulis diagnosis.</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>{$submitting ? 'Membuat...' : 'Buat surat'}</Form.Button>
</form>
