<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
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
</script>

<ul class="space-y-3 text-sm">
	{#each notes as note (note.id)}
		<li class="space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<Badge variant="outline">{NOTE_KIND_LABEL[note.kind as NoteKind]}</Badge>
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
