<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Component } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type { ActionSize, ActionVariant } from './button-style.ts';

	// Tombol aksi yang meminta alasan atau catatan sebelum dikirim.
	type Props = {
		label: string;
		title: string;
		description: string;
		icon?: Component;
		action: string;
		fields?: Record<string, string | number>;
		reasonLabel?: string;
		required?: boolean;
		variant?: ActionVariant;
		size?: ActionSize;
		disabled?: boolean;
	};

	let {
		label,
		title,
		description,
		icon: Icon,
		action,
		fields = {},
		reasonLabel = 'Alasan',
		required = true,
		variant = 'outline',
		size = 'default',
		disabled = false
	}: Props = $props();

	const id = $props.id();
	let open = $state(false);
	let submitting = $state(false);
	let errorText = $state('');

	const submit: SubmitFunction<{ notice?: string }, { notice?: string }> = () => {
		submitting = true;
		errorText = '';
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'failure') {
				errorText = result.data?.notice ?? 'Aksi gagal. Coba lagi.';
				return;
			}
			open = false;
			await update();
			if (result.type === 'success' && result.data?.notice) toast.success(result.data.notice);
		};
	};
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} {variant} {size} {disabled}>
				{#if Icon}<Icon />{/if}
				{label}
			</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content>
		<form method="POST" {action} class="space-y-4" use:enhance={submit}>
			<Dialog.Header>
				<Dialog.Title>{title}</Dialog.Title>
				<Dialog.Description>{description}</Dialog.Description>
			</Dialog.Header>
			{#each Object.entries(fields) as [name, value] (name)}
				<input type="hidden" {name} {value} />
			{/each}
			<div class="space-y-2">
				<Label for="{id}-reason">{reasonLabel}</Label>
				<Textarea id="{id}-reason" name="reason" {required} maxlength={500} />
			</div>
			{#if errorText}
				<p class="text-sm text-destructive" role="alert">{errorText}</p>
			{/if}
			<Dialog.Footer>
				<Button type="submit" disabled={submitting}>
					{submitting ? 'Menyimpan...' : label}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
