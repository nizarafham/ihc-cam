<script lang="ts">
	import StatusBadge from './status-badge.svelte';

	let { isActive }: { isActive: boolean } = $props();
</script>

<StatusBadge tone={isActive ? 'success' : 'danger'}>{isActive ? 'Aktif' : 'Nonaktif'}</StatusBadge>
