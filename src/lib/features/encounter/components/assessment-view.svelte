<script lang="ts">
	import { allergyText } from '#lib/features/patient/allergy.ts';
	import { formatDateTime } from '#lib/format.ts';

	type Assessment = {
		chiefComplaint: string;
		history: string | null;
		allergyStatus: string;
		allergies: string | null;
		routineMedication: string | null;
		workRisk: string | null;
		systolic: number | null;
		diastolic: number | null;
		pulse: number | null;
		respiratoryRate: number | null;
		temperature: string | null;
		oxygenSaturation: number | null;
		weightKg: string | null;
		heightCm: string | null;
		updatedAt: Date;
		updatedByName: string;
	};

	let { assessment }: { assessment: Assessment } = $props();

	const withUnit = (value: number | string | null, unit: string) =>
		value === null ? null : `${value} ${unit}`;

	const bloodPressure = $derived(
		assessment.systolic === null && assessment.diastolic === null
			? null
			: `${assessment.systolic ?? '-'}/${assessment.diastolic ?? '-'} mmHg`
	);
	const measurements = $derived([
		{ label: 'Tensi', value: bloodPressure },
		{ label: 'Nadi', value: withUnit(assessment.pulse, 'x/menit') },
		{ label: 'Napas', value: withUnit(assessment.respiratoryRate, 'x/menit') },
		{ label: 'Suhu', value: withUnit(assessment.temperature, '°C') },
		{ label: 'SpO2', value: withUnit(assessment.oxygenSaturation, '%') },
		{ label: 'Berat', value: withUnit(assessment.weightKg, 'kg') },
		{ label: 'Tinggi', value: withUnit(assessment.heightCm, 'cm') }
	]);
	const notes = $derived([
		{ label: 'Keluhan utama', value: assessment.chiefComplaint },
		{ label: 'Riwayat singkat', value: assessment.history },
		{ label: 'Alergi', value: allergyText(assessment) },
		{ label: 'Obat rutin', value: assessment.routineMedication },
		{ label: 'Faktor risiko kerja', value: assessment.workRisk }
	]);
</script>

<div class="space-y-4 text-sm">
	<dl class="grid grid-cols-2 gap-4 sm:grid-cols-4">
		{#each measurements as row (row.label)}
			<div>
				<dt class="text-muted-foreground">{row.label}</dt>
				<dd class="font-medium">{row.value ?? '-'}</dd>
			</div>
		{/each}
	</dl>
	<dl class="grid gap-4 sm:grid-cols-2">
		{#each notes as row (row.label)}
			<div>
				<dt class="text-muted-foreground">{row.label}</dt>
				<dd class="whitespace-pre-line">{row.value ?? '-'}</dd>
			</div>
		{/each}
	</dl>
	<p class="text-xs text-muted-foreground">
		Terakhir diisi {assessment.updatedByName}, {formatDateTime(assessment.updatedAt)}
	</p>
</div>
