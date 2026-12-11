<script lang="ts">
	import PowerIcon from '@lucide/svelte/icons/power';
	import PowerOffIcon from '@lucide/svelte/icons/power-off';
	import ActionButton from './action-button.svelte';

	// Tombol Aktifkan atau Nonaktifkan. Master tidak dihapus, hanya dinonaktifkan.
	type Props = { name: string; isActive: boolean; fields?: Record<string, string | number> };

	let { name, isActive, fields = {} }: Props = $props();

	const label = $derived(isActive ? 'Nonaktifkan' : 'Aktifkan');
	const tone = $derived(isActive ? 'danger' : 'success');
</script>

<ActionButton
	action="?/ubahStatus"
	confirm={{ title: `${label} ${name}?`, label, tone }}
	fields={{ ...fields, isActive: String(!isActive) }}
	{tone}
	size="sm"
>
	{#if isActive}<PowerOffIcon />{:else}<PowerIcon />{/if}
	{label}
</ActionButton>
