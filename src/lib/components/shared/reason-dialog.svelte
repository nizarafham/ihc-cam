<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Component } from 'svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { toastResult, type ActionData } from './action-toast.ts';
	import type { ActionSize, ButtonTone } from './button-style.ts';
	import ToneButton from './tone-button.svelte';

	// Tombol aksi yang dikonfirmasi sambil meminta alasan atau catatan.
	type Props = {
		label: string;
		title: string;
		description: string;
		icon?: Component;
		action: string;
		fields?: Record<string, string | number>;
		reasonLabel?: string;
		required?: boolean;
		tone?: ButtonTone;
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
		tone = 'danger',
		size = 'default',
		disabled = false
	}: Props = $props();

	const id = $props.id();
	let open = $state(false);
	let submitting = $state(false);

	const submit: SubmitFunction<ActionData, ActionData> = () => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			toastResult(result);
			if (result.type !== 'success') return;
			open = false;
			await update();
		};
	};
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Trigger>
		{#snippet child({ props })}
			<ToneButton {...props} {tone} {size} {disabled}>
				{#if Icon}<Icon />{/if}
				{label}
			</ToneButton>
		{/snippet}
	</AlertDialog.Trigger>
	<AlertDialog.Content>
		<form method="POST" {action} class="space-y-4" use:enhance={submit}>
			<AlertDialog.Header>
				<AlertDialog.Title>{title}</AlertDialog.Title>
				<AlertDialog.Description>{description}</AlertDialog.Description>
			</AlertDialog.Header>
			{#each Object.entries(fields) as [name, value] (name)}
				<input type="hidden" {name} {value} />
			{/each}
			<div class="space-y-2">
				<Label for="{id}-reason">{reasonLabel}</Label>
				<Textarea id="{id}-reason" name="reason" {required} maxlength={500} />
			</div>
			<AlertDialog.Footer>
				<AlertDialog.Cancel variant="secondary">Kembali</AlertDialog.Cancel>
				<ToneButton type="submit" {tone} disabled={submitting}>
					{submitting ? 'Menyimpan...' : label}
				</ToneButton>
			</AlertDialog.Footer>
		</form>
	</AlertDialog.Content>
</AlertDialog.Root>
