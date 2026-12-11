<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { TONE_CLASS, type Tone } from './tone.ts';

	let { tone, children }: { tone: Tone; children: Snippet } = $props();
</script>

<Badge class={TONE_CLASS[tone]}>{@render children()}</Badge>
