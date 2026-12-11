<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { ENCOUNTER_STATUS, ENCOUNTER_STATUS_LABEL, type EncounterStatus } from '../constants.ts';

	let { status }: { status: string } = $props();

	const value = $derived(status as EncounterStatus);
	const variant = $derived.by(() => {
		if (value === ENCOUNTER_STATUS.CANCELLED) return 'destructive';
		if (value === ENCOUNTER_STATUS.FINISHED) return 'outline';
		return 'secondary';
	});
</script>

<Badge {variant}>{ENCOUNTER_STATUS_LABEL[value]}</Badge>
