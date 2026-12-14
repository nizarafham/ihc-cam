<script lang="ts">
	import { untrack } from 'svelte';
	import logo from '#lib/assets/logo-ihc-warna-kecil.png';
	import { superForm } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { loginSchema } from '#lib/features/account/schema.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// superforms memperbarui form sendiri lewat enhance; hanya nilai awal yang dipakai.
	const form = superForm(
		untrack(() => data.form),
		{ validators: zod4Client(loginSchema) }
	);
	const { form: formData, enhance, message, submitting } = form;
</script>

<svelte:head>
	<title>Masuk · IHC</title>
</svelte:head>

<main class="flex min-h-svh items-center justify-center bg-muted p-6">
	<Card.Root class="w-full max-w-sm">
		<Card.Header>
			<img src={logo} alt="Aplikasi IHC" class="mx-auto size-20" />
		</Card.Header>
		<Card.Content>
			<form method="POST" action="?/masuk" class="space-y-4" use:enhance>
				{#if $message}
					<Alert.Root variant="destructive">
						<Alert.Description>{$message}</Alert.Description>
					</Alert.Root>
				{/if}
				<Form.Field {form} name="email">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Email</Form.Label>
							<Input {...props} type="email" autocomplete="username" bind:value={$formData.email} />
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
				<Form.Field {form} name="password">
					<Form.Control>
						{#snippet children({ props })}
							<Form.Label>Password</Form.Label>
							<Input
								{...props}
								type="password"
								autocomplete="current-password"
								bind:value={$formData.password}
							/>
						{/snippet}
					</Form.Control>
					<Form.FieldErrors />
				</Form.Field>
				<Form.Button class="w-full" disabled={$submitting}>
					{$submitting ? 'Memproses...' : 'Masuk'}
				</Form.Button>
			</form>
		</Card.Content>
	</Card.Root>
</main>
