<script lang="ts">
	import PowerIcon from '@lucide/svelte/icons/power';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';

	let { isActive }: { isActive: boolean } = $props();
</script>

{#if isActive}
	<PowerOffIcon />
	Nonaktifkan
{:else}
	<PowerIcon />
	Aktifkan
{/if}
