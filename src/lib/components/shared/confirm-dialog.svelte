<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { answerConfirm, confirmation } from './confirm.svelte.ts';
	import ToneButton from './tone-button.svelte';

	// Tombol kembali browser saat dialog terbuka berarti batal.
	beforeNavigate(() => answerConfirm(false));

	function onOpenChange(isOpen: boolean) {
		if (!isOpen) answerConfirm(false);
	}
</script>

<!-- Dibuat ulang setiap bertanya, supaya selalu tampil di atas dialog form yang sedang terbuka. -->
{#key confirmation.request}
	<AlertDialog.Root open={confirmation.isOpen} {onOpenChange}>
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{confirmation.request?.title}</AlertDialog.Title>
				{#if confirmation.request?.description}
					<AlertDialog.Description>{confirmation.request.description}</AlertDialog.Description>
				{/if}
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel variant="secondary">Batal</AlertDialog.Cancel>
				<ToneButton tone={confirmation.request?.tone} onclick={() => answerConfirm(true)}>
					{confirmation.request?.label}
				</ToneButton>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	</AlertDialog.Root>
{/key}
