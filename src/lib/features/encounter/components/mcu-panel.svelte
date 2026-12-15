<script lang="ts">
	import type { SuperValidated } from 'sveltekit-superforms';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { formatCalendarDate, formatDateTime, formatNumber } from '#lib/format.ts';
	import type { McuHistory } from '#lib/integrations/medicalcitra/types.ts';
	import { currentFitness } from '../fitness.ts';
	import type { FitnessInput } from '../schema.ts';
	import FitnessForm from './fitness-form.svelte';
	import WorkStatusBadge from './work-status-badge.svelte';

	type Props = {
		history: Promise<McuHistory>;
		changes: {
			id: number;
			encounterNumber: string;
			statusBefore: string;
			statusAfter: string;
			reason: string;
			decidedAt: Date;
			deciderName: string;
		}[];
		// Terisi hanya untuk dokter yang sedang memeriksa.
		form: SuperValidated<FitnessInput> | null;
	};

	let { history, changes, form }: Props = $props();

	// Hasil lama tetap tampil sampai yang baru datang, supaya panel tidak berkedip setiap ada aksi.
	let loaded = $state.raw<McuHistory | null>(null);
	$effect(() => {
		const pending = history;
		void pending.then((result) => {
			if (pending === history) loaded = result;
		});
	});

	const current = $derived(loaded ? currentFitness(loaded.summaries, changes) : null);
</script>

<div class="space-y-4 text-sm">
	{#if loaded === null}
		<div class="space-y-2" aria-label="Memuat ringkasan MCU" role="status">
			<Skeleton class="h-4 w-full" />
			<Skeleton class="h-4 w-2/3" />
		</div>
	{:else}
		{#if current}
			<div>
				<p class="text-muted-foreground">Status kelayakan kerja sekarang</p>
				<WorkStatusBadge status={current.status} />
			</div>
		{/if}
		{#if form && current}
			{@const status = current.status}
			<FormDialog
				label="Ubah status kelayakan kerja"
				title="Ubah status kelayakan kerja"
				description="Status lama, status baru, dan alasannya tercatat atas nama Anda."
				tone="info"
				size="sm"
			>
				{#snippet children(close)}
					<FitnessForm data={form} current={status} onDone={close} />
				{/snippet}
			</FormDialog>
		{:else if form}
			<p class="text-muted-foreground">
				Status kelayakan kerja belum bisa diubah karena status awalnya belum diketahui.
			</p>
		{/if}

		{#if loaded.bmi}
			<p>
				<span class="text-muted-foreground">BMI:</span>
				{formatNumber(loaded.bmi.score)} ({loaded.bmi.category})
			</p>
		{/if}

		{#each loaded.summaries as summary (summary.encounterId)}
			<div class="space-y-1 border-t pt-3">
				<p class="font-medium">MCU {formatCalendarDate(summary.mcuDate)}</p>
				{#if summary.doctorName}
					<p class="text-xs text-muted-foreground">{summary.doctorName}</p>
				{/if}
				<WorkStatusBadge status={summary.workStatus} />
				{#if summary.recommendations.length > 0}
					<p class="text-muted-foreground">Anjuran:</p>
					<ul class="list-inside list-disc">
						{#each summary.recommendations as recommendation, index (index)}
							<li>{recommendation}</li>
						{/each}
					</ul>
				{/if}
			</div>
		{:else}
			<p class="text-muted-foreground">Ringkasan MCU belum tersedia.</p>
		{/each}
	{/if}

	{#if changes.length > 0}
		<div class="space-y-2 border-t pt-3">
			<p class="font-medium">Perubahan status oleh dokter IHC</p>
			<ul class="space-y-2">
				{#each changes as change (change.id)}
					<li>
						<p>
							<WorkStatusBadge status={change.statusBefore} /> → <WorkStatusBadge
								status={change.statusAfter}
							/>
						</p>
						<p>{change.reason}</p>
						<p class="text-xs text-muted-foreground">
							{change.deciderName}, {formatDateTime(change.decidedAt)} (kunjungan {change.encounterNumber})
						</p>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
