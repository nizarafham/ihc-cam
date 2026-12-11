<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import type { ActionSize, ButtonTone } from './button-style.ts';
	import ToneButton from './tone-button.svelte';

	// Tombol yang membuka form di dialog. Isi form dibuat ulang setiap dialog dibuka.
	type Props = {
		label: string;
		title: string;
		description?: string;
		icon?: Component;
		tone?: ButtonTone;
		size?: ActionSize;
		disabled?: boolean;
		children: Snippet<[() => void]>;
	};

	let {
		label,
		title,
		description,
		icon: Icon,
		tone = 'primary',
		size = 'default',
		disabled = false,
		children
	}: Props = $props();

	let open = $state(false);
	const close = () => (open = false);
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<ToneButton {...props} {tone} {size} {disabled}>
				{#if Icon}<Icon />{/if}
				{label}
			</ToneButton>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content class="max-h-svh overflow-y-auto sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
			{#if description}<Dialog.Description>{description}</Dialog.Description>{/if}
		</Dialog.Header>
		{@render children(close)}
	</Dialog.Content>
</Dialog.Root>
