<script lang="ts">
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { allergyText, type Allergy } from '../allergy.ts';
	import { ALLERGY_STATUS } from '../constants.ts';

	let { allergy }: { allergy: Allergy } = $props();
</script>

{#if allergy.allergyStatus === ALLERGY_STATUS.KNOWN}
	<Alert.Root variant="destructive">
		<TriangleAlertIcon />
		<Alert.Title>Alergi: {allergyText(allergy)}</Alert.Title>
	</Alert.Root>
{:else}
	<p class="flex items-center gap-2 text-sm">
		<span class="text-muted-foreground">Alergi</span>
		<StatusBadge tone={allergy.allergyStatus === ALLERGY_STATUS.NONE ? 'success' : 'warning'}>
			{allergyText(allergy)}
		</StatusBadge>
	</p>
{/if}
