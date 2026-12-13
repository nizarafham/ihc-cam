<script lang="ts">
	import { resolve } from '$app/paths';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import BackButton from '#lib/components/shared/back-button.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import LetterSheet from '#lib/features/letter/components/letter-sheet.svelte';
	import { LETTER_TYPE_LABEL } from '#lib/features/letter/constants.ts';
	import { formatDateTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const letter = $derived(data.letter);
</script>

<svelte:head>
	<title>{LETTER_TYPE_LABEL[letter.content.type]} {letter.number} · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6" data-sveltekit-preload-data="false">
	<div class="flex flex-wrap items-center justify-between gap-2 print:hidden">
		<BackButton
			href={resolve('/(app)/kunjungan/[nomor]', { nomor: data.encounterNumber })}
			label="Kunjungan"
		/>
		{#if !letter.voidedAt}
			<Button variant="secondary" onclick={() => window.print()}>
				<PrinterIcon />
				PDF
			</Button>
		{/if}
	</div>

	{#if letter.voidedAt}
		<!-- Tetap tercetak, supaya surat batal tidak bisa dipakai sebagai surat sah. -->
		<Alert.Root variant="destructive">
			<Alert.Title>Surat ini dibatalkan dan tidak berlaku</Alert.Title>
			<Alert.Description>
				{letter.voiderName}, {formatDateTime(letter.voidedAt)}: {letter.voidReason}
			</Alert.Description>
		</Alert.Root>
	{/if}

	<LetterSheet number={letter.number} content={letter.content} />
</div>
