<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import type { ActionSize, ActionVariant } from './button-style.ts';

	// Tombol yang membuka form di dialog. Isi form dibuat ulang setiap dialog dibuka.
	type Props = {
		label: string;
		title: string;
		description: string;
		icon?: Component;
		variant?: ActionVariant;
		size?: ActionSize;
		disabled?: boolean;
		children: Snippet<[() => void]>;
	};

	let {
		label,
		title,
		description,
		icon: Icon,
		variant = 'default',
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
			<Button {...props} {variant} {size} {disabled}>
				{#if Icon}<Icon />{/if}
				{label}
			</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content class="max-h-svh overflow-y-auto sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
			<Dialog.Description>{description}</Dialog.Description>
		</Dialog.Header>
		{@render children(close)}
	</Dialog.Content>
</Dialog.Root>
