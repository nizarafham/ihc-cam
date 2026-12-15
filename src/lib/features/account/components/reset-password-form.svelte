<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { resetPasswordSchema, type ResetPasswordInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<ResetPasswordInput>;
		userName: string;
		onDone: () => void;
	};

	let { data, userName, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(resetPasswordSchema),
			confirm: () => ({
				title: `Atur ulang password ${userName}?`,
				description: 'Password lama tidak berlaku lagi dan akun ini keluar dari semua perangkat.',
				label: 'Atur ulang',
				tone: 'warning'
			}),
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;
</script>

<form method="POST" action="?/aturUlangPassword" class="space-y-4" use:enhance>
	<Form.Field {form} name="password">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Password baru</Form.Label>
				<Input
					{...props}
					type="password"
					autocomplete="new-password"
					bind:value={$formData.password}
				/>
			{/snippet}
		</Form.Control>
		<Form.Description>
			Minimal 12 karakter. Berikan ke orangnya langsung, lalu minta ia menggantinya di Profil.
		</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Atur ulang password'}
	</Form.Button>
</form>
