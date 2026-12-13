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
		number: string;
		type: LetterType;
		issuerName: string;
		issuedAt: Date;
		voidedAt: Date | null;
		voiderName: string | null;
		voidReason: string | null;
	};

	type Props = { encounterNumber: string; letters: Letter[]; canVoid: boolean };

	let { encounterNumber, letters, canVoid }: Props = $props();

	const letterHref = (letterNumber: string) =>
		resolve('/(app)/kunjungan/[nomor]/surat/[nomorSurat]', {
			nomor: encounterNumber,
			nomorSurat: letterNumber
		});
</script>

<ul class="divide-y text-sm">
	{#each letters as letter (letter.id)}
		<li class="flex flex-wrap items-start justify-between gap-2 py-2">
			<div class="space-y-1">
				<p class="font-medium" class:line-through={letter.voidedAt}>
					{LETTER_TYPE_LABEL[letter.type]}
					{letter.number}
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
				<Button href={letterHref(letter.number)} variant="secondary" size="sm">
					<PrinterIcon />
					PDF
				</Button>
				{#if canVoid && !letter.voidedAt}
					<ReasonDialog
						label="Batalkan"
						icon={BanIcon}
						title="Batalkan {LETTER_TYPE_LABEL[letter.type].toLowerCase()} {letter.number}"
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
