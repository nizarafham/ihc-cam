<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Snippet } from 'svelte';
	import { toastResult, type ActionData } from './action-toast.ts';
	import type { ActionSize, ButtonTone } from './button-style.ts';
	import { askConfirm, type ConfirmRequest } from './confirm.svelte.ts';
	import ToneButton from './tone-button.svelte';

	// Tombol yang mengirim aksi setelah dikonfirmasi. Hasilnya tampil sebagai pemberitahuan.
	type Props = {
		action: string;
		confirm: ConfirmRequest;
		// Pemberitahuan jika aksi yang berhasil pindah ke halaman lain.
		redirectText?: string;
		fields?: Record<string, string | number>;
		// Diisi jika ada isian di luar form ini yang ikut dikirim lewat atribut `form`.
		formId?: string;
		tone?: ButtonTone;
		size?: ActionSize;
		disabled?: boolean;
		children: Snippet;
	};

	let {
		action,
		confirm,
		redirectText,
		fields = {},
		formId,
		tone = 'primary',
		size = 'default',
		disabled = false,
		children
	}: Props = $props();

	let submitting = $state(false);

	const submit: SubmitFunction<ActionData, ActionData> = async ({ cancel }) => {
		if (!(await askConfirm(confirm))) {
			cancel();
			return;
		}
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			toastResult(result, redirectText);
			if (result.type === 'success' || result.type === 'redirect') await update({ reset: false });
		};
	};
</script>

<form id={formId} method="POST" {action} use:enhance={submit}>
	{#each Object.entries(fields) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	<ToneButton type="submit" {tone} {size} disabled={disabled || submitting}>
		{@render children()}
	</ToneButton>
</form>
