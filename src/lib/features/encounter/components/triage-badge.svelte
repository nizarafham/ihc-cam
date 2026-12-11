<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { TRIAGE_LABEL, type Triage } from '../constants.ts';

	let { triage }: { triage: string | null } = $props();

	const DOT: Record<Triage, string> = {
		RED: 'bg-destructive',
		YELLOW: 'bg-warning',
		GREEN: 'bg-success'
	};
	const value = $derived(triage as Triage | null);
</script>

{#if value}
	<Badge variant="outline">
		<span class="size-2 rounded-full {DOT[value]}" aria-hidden="true"></span>
		{TRIAGE_LABEL[value]}
	</Badge>
{:else}
	<span class="text-sm text-muted-foreground">Belum diasesmen</span>
{/if}
