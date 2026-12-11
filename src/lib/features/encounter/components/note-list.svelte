<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import type { Tone } from '#lib/components/shared/tone.ts';
	import { formatDateTime } from '#lib/format.ts';
	import { NOTE_KIND_LABEL, type NoteKind } from '../constants.ts';

	type Note = {
		id: number;
		kind: string;
		text: string;
		reason: string | null;
		authorName: string;
		createdAt: Date;
	};

	let { notes }: { notes: Note[] } = $props();

	const TONE: Record<NoteKind, Tone> = { PROGRESS: 'info', ADDENDUM: 'warning' };
</script>

<ul class="space-y-3 text-sm">
	{#each notes as note (note.id)}
		<li class="space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<StatusBadge tone={TONE[note.kind as NoteKind]}>
					{NOTE_KIND_LABEL[note.kind as NoteKind]}
				</StatusBadge>
				<span class="text-xs text-muted-foreground">
					{note.authorName}, {formatDateTime(note.createdAt)}
				</span>
			</div>
			<p class="whitespace-pre-line">{note.text}</p>
			{#if note.reason}
				<p class="text-muted-foreground">Alasan: {note.reason}</p>
			{/if}
		</li>
	{:else}
		<li class="text-muted-foreground">Belum ada catatan.</li>
	{/each}
</ul>
