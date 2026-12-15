<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { changePasswordSchema, type ChangePasswordInput } from '../schema.ts';

	type Props = { data: SuperValidated<ChangePasswordInput>; onDone: () => void };

	let { data, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(changePasswordSchema),
			confirm: {
				title: 'Ganti password?',
				description: 'Akun ini keluar dari perangkat lain.',
				label: 'Ganti password'
			},
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;

	const FIELDS = [
		{ name: 'currentPassword', label: 'Password sekarang', autocomplete: 'current-password' },
		{ name: 'newPassword', label: 'Password baru', autocomplete: 'new-password' },
		{ name: 'confirmPassword', label: 'Ulangi password baru', autocomplete: 'new-password' }
	] as const;
</script>

<form method="POST" action="?/gantiPassword" class="space-y-4" use:enhance>
	{#each FIELDS as field (field.name)}
		<Form.Field {form} name={field.name}>
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>{field.label}</Form.Label>
					<Input
						{...props}
						type="password"
						autocomplete={field.autocomplete}
						bind:value={$formData[field.name]}
					/>
				{/snippet}
			</Form.Control>
			{#if field.name === 'newPassword'}
				<Form.Description>Minimal 12 karakter.</Form.Description>
			{/if}
			<Form.FieldErrors />
		</Form.Field>
	{/each}
	<Form.Button disabled={$submitting}>
		{$submitting ? 'Menyimpan...' : 'Ganti password'}
	</Form.Button>
</form>
