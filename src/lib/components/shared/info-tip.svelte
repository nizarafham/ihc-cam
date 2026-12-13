<script lang="ts">
	import InfoIcon from '@lucide/svelte/icons/info';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';

	// Ikon kecil di samping istilah; penjelasannya muncul saat disorot atau difokus.
	let { label, text }: { label: string; text: string } = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger
		type="button"
		class="inline-flex text-muted-foreground hover:text-foreground"
		aria-label="Penjelasan {label}"
	>
		<InfoIcon class="size-4" />
	</Tooltip.Trigger>
	<Tooltip.Content>{text}</Tooltip.Content>
</Tooltip.Root>
