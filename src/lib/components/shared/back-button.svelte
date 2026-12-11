<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import { Button } from '#lib/components/ui/button/index.js';

	let { href, label }: { href: string; label: string } = $props();
</script>

<Button {href} variant="secondary" size="sm">
	<ArrowLeftIcon />
	{label}
</Button>
