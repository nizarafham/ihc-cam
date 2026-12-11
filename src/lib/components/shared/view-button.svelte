<script lang="ts">
	import EyeIcon from '@lucide/svelte/icons/eye';
	import { Button } from '#lib/components/ui/button/index.js';

	let { href, label = 'Lihat' }: { href: string; label?: string } = $props();
</script>

<Button {href} variant="secondary" size="sm">
	<EyeIcon />
	{label}
</Button>
