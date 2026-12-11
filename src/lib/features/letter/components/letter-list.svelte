<script lang="ts">
	import { resolve } from '$app/paths';
	import BanIcon from '@lucide/svelte/icons/ban';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import ReasonDialog from '#lib/components/shared/reason-dialog.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDateTime } from '#lib/format.ts';
	import { LETTER_TYPE_LABEL, type LetterType } from '../constants.ts';

	type Letter = {
		id: number;
		type: LetterType;
		issuerName: string;
		issuedAt: Date;
		voidedAt: Date | null;
		voiderName: string | null;
		voidReason: string | null;
	};

	type Props = { encounterId: number; letters: Letter[]; canVoid: boolean };

	let { encounterId, letters, canVoid }: Props = $props();

	const letterHref = (letterId: number) =>
		resolve('/(app)/kunjungan/[id]/surat/[suratId]', {
			id: String(encounterId),
			suratId: String(letterId)
		});
</script>

<ul class="divide-y text-sm">
	{#each letters as letter (letter.id)}
		<li class="flex flex-wrap items-start justify-between gap-2 py-2">
			<div class="space-y-1">
				<p class="font-medium" class:line-through={letter.voidedAt}>
					{LETTER_TYPE_LABEL[letter.type]} #{letter.id}
				</p>
				<p class="text-xs text-muted-foreground">
					{letter.issuerName}, {formatDateTime(letter.issuedAt)}
				</p>
				{#if letter.voidedAt}
					<p class="text-xs text-muted-foreground">
						<StatusBadge tone="danger">Dibatalkan</StatusBadge>
						{letter.voiderName}, {formatDateTime(letter.voidedAt)}: {letter.voidReason}
					</p>
				{/if}
			</div>
			<div class="flex flex-wrap gap-2">
				<Button href={letterHref(letter.id)} variant="secondary" size="sm">
					<PrinterIcon />
					PDF
				</Button>
				{#if canVoid && !letter.voidedAt}
					<ReasonDialog
						label="Batalkan"
						icon={BanIcon}
						title="Batalkan {LETTER_TYPE_LABEL[letter.type].toLowerCase()} #{letter.id}"
						description="Surat yang salah dibatalkan, lalu dibuat surat baru."
						action="?/batalSurat"
						fields={{ letterId: letter.id }}
						size="sm"
					/>
				{/if}
			</div>
		</li>
	{:else}
		<li class="py-2 text-muted-foreground">Belum ada surat.</li>
	{/each}
</ul>
