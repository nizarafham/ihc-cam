<script lang="ts">
	import { DIAGNOSIS_KIND_LABEL, type DiagnosisKind } from '#lib/features/encounter/constants.ts';
	import { SEX_LABEL, type Sex } from '#lib/features/patient/constants.ts';
	import { formatCalendarDate } from '#lib/format.ts';
	import { LETTER_TYPE, LETTER_TYPE_LABEL } from '../constants.ts';
	import type { LetterContent } from '../schema.ts';

	type Props = { letterId: number; content: LetterContent };

	let { letterId, content }: Props = $props();

	const identity = $derived([
		{ label: 'Nama', value: content.patient.name },
		{ label: 'NIK', value: content.patient.employeeNumber ?? '-' },
		{ label: 'Tanggal lahir', value: formatCalendarDate(content.patient.birthDate) },
		{ label: 'Jenis kelamin', value: SEX_LABEL[content.patient.sex as Sex] },
		{ label: 'Perusahaan', value: content.companyName },
		{ label: 'Bagian', value: content.patient.department ?? '-' }
	]);
</script>

<article class="space-y-6 text-sm">
	<header class="space-y-1 border-b pb-4 text-center">
		<p class="font-medium">{content.clinicName}</p>
		<h1 class="text-2xl font-semibold">{LETTER_TYPE_LABEL[content.type]}</h1>
		<p class="text-muted-foreground">Nomor {letterId}</p>
	</header>

	{#if content.type === LETTER_TYPE.REFERRAL}
		<div>
			<p>Kepada Yth.</p>
			<p class="font-medium whitespace-pre-line">{content.referredTo}</p>
		</div>
		<p>Mohon pemeriksaan dan penanganan lebih lanjut untuk pasien berikut:</p>
	{:else}
		<p>Yang bertanda tangan di bawah ini menerangkan bahwa:</p>
	{/if}

	<dl class="grid grid-cols-2 gap-2">
		{#each identity as row (row.label)}
			<div>
				<dt class="text-muted-foreground">{row.label}</dt>
				<dd class="font-medium">{row.value}</dd>
			</div>
		{/each}
	</dl>

	{#if content.type === LETTER_TYPE.SICK_LEAVE}
		<p>
			telah diperiksa dan memerlukan istirahat selama
			<span class="font-medium">{content.restDays} hari</span>, dari tanggal
			{formatCalendarDate(content.restFrom)} sampai dengan {formatCalendarDate(content.restUntil)}.
		</p>
		{#if content.note}<p class="whitespace-pre-line">Keterangan: {content.note}</p>{/if}
		<p>Demikian surat keterangan ini dibuat untuk digunakan sebagaimana mestinya.</p>
	{:else}
		{#snippet section(label: string, text: string)}
			<div>
				<h2 class="font-medium">{label}</h2>
				<p class="whitespace-pre-line">{text}</p>
			</div>
		{/snippet}
		{@render section('Alasan rujukan', content.reason)}
		{@render section('Riwayat', content.history)}
		{@render section('Hasil pemeriksaan', content.findings)}
		<div>
			<h2 class="font-medium">Diagnosis</h2>
			<ul>
				{#each content.diagnoses as diagnosis (diagnosis.icd10Code)}
					<li>
						{diagnosis.icd10Code}
						{diagnosis.name} ({DIAGNOSIS_KIND_LABEL[diagnosis.kind as DiagnosisKind].toLowerCase()})
					</li>
				{/each}
			</ul>
		</div>
		{@render section('Tindakan dan obat yang sudah diberikan', content.treatment ?? '-')}
		<p>Terima kasih atas kerja samanya.</p>
	{/if}

	<footer class="flex justify-end pt-8">
		<div class="w-64 space-y-16">
			<div>
				<p>{formatCalendarDate(content.issuedOn)}</p>
				<p>Dokter pemeriksa</p>
			</div>
			<div class="border-t pt-1">
				<p class="font-medium">{content.doctorName}</p>
				<p>SIP:</p>
			</div>
		</div>
	</footer>
</article>
