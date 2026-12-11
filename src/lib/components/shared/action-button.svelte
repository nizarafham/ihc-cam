<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Snippet } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { ActionSize, ActionVariant } from './button-style.ts';

	// Tombol yang langsung mengirim aksi. Kegagalan tampil sebagai toast.
	type Props = {
		action: string;
		fields?: Record<string, string | number>;
		variant?: ActionVariant;
		size?: ActionSize;
		disabled?: boolean;
		children: Snippet;
	};

	let {
		action,
		fields = {},
		variant = 'default',
		size = 'default',
		disabled = false,
		children
	}: Props = $props();

	let submitting = $state(false);

	const submit: SubmitFunction<undefined, { notice?: string }> = () => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'failure') {
				toast.error(result.data?.notice ?? 'Aksi gagal. Coba lagi.');
				return;
			}
			await update();
		};
	};
</script>

<form method="POST" {action} use:enhance={submit}>
	{#each Object.entries(fields) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	<Button type="submit" {variant} {size} disabled={disabled || submitting}>
		{@render children()}
	</Button>
</form>
