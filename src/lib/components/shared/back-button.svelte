<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import { Button } from '#lib/components/ui/button/index.js';

	let { href, label }: { href: string; label: string } = $props();
</script>

<Button {href} variant="ghost" size="sm" class="-ml-3 text-muted-foreground">
	<ArrowLeftIcon />
	{label}
</Button>
