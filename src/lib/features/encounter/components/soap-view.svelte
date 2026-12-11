<script lang="ts">
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import { formatDateTime } from '#lib/format.ts';
	import {
		DIAGNOSIS_KIND_LABEL,
		WORK_RELATEDNESS_LABEL,
		type DiagnosisKind,
		type WorkRelatedness
	} from '../constants.ts';

	type Props = {
		soap: {
			subjective: string;
			objective: string;
			assessment: string;
			plan: string;
			workRelatedness: string;
			updatedAt: Date;
			updatedByName: string;
		};
		diagnoses: { id: number; kind: string; icd10Code: string; name: string }[];
	};

	let { soap, diagnoses }: Props = $props();

	const sections = $derived([
		{ label: 'Subjective', value: soap.subjective },
		{ label: 'Objective', value: soap.objective },
		{ label: 'Assessment', value: soap.assessment },
		{ label: 'Plan', value: soap.plan }
	]);
</script>

<div class="space-y-4 text-sm">
	<dl class="grid gap-4 sm:grid-cols-2">
		{#each sections as section (section.label)}
			<div>
				<dt class="text-muted-foreground">{section.label}</dt>
				<dd class="whitespace-pre-line">{section.value || '-'}</dd>
			</div>
		{/each}
	</dl>
	<div class="space-y-1">
		<p class="text-muted-foreground">Diagnosis</p>
		<ul class="space-y-1">
			{#each diagnoses as diagnosis (diagnosis.id)}
				<li class="flex flex-wrap items-center gap-2">
					<StatusBadge tone="info">
						{DIAGNOSIS_KIND_LABEL[diagnosis.kind as DiagnosisKind]}
					</StatusBadge>
					<span class="font-mono">{diagnosis.icd10Code}</span>
					<span>{diagnosis.name}</span>
				</li>
			{:else}
				<li>-</li>
			{/each}
		</ul>
	</div>
	<p>
		<span class="text-muted-foreground">Kaitan dengan pekerjaan:</span>
		{WORK_RELATEDNESS_LABEL[soap.workRelatedness as WorkRelatedness]}
	</p>
	<p class="text-xs text-muted-foreground">
		Terakhir diisi {soap.updatedByName}, {formatDateTime(soap.updatedAt)}
	</p>
</div>
