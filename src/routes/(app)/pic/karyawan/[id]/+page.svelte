<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import WorkStatusBadge from '#lib/features/encounter/components/work-status-badge.svelte';
	import { formatCalendarDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const subtitle = $derived(
		[data.employee.employeeNumber, data.employee.department, data.company.companyName]
			.filter(Boolean)
			.join(' · ')
	);
	const backHref = $derived(
		`${resolve('/(app)/pic/karyawan')}?perusahaan=${encodeURIComponent(data.company.companyId)}`
	);
</script>

<svelte:head>
	<title>{data.employee.name} · Karyawan · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader title={data.employee.name} {subtitle} back={{ href: backHref, label: 'Karyawan' }} />

	<Card.Root>
		<Card.Header>
			<Card.Title>Ringkasan MCU</Card.Title>
		</Card.Header>
		<Card.Content class="space-y-4 text-sm">
			{#each data.summaries as summary (summary.encounterId)}
				<div class="space-y-1 border-t pt-3 first:border-t-0 first:pt-0">
					<p class="font-medium">MCU {formatCalendarDate(summary.mcuDate)}</p>
					<WorkStatusBadge status={summary.workStatus} />
					{#if summary.workStatusAfterFollowUp}
						<p>
							Setelah tindak lanjut: <WorkStatusBadge status={summary.workStatusAfterFollowUp} />
						</p>
					{/if}
					<p><span class="text-muted-foreground">Kesimpulan:</span> {summary.conclusion}</p>
					<p><span class="text-muted-foreground">Saran:</span> {summary.recommendation}</p>
				</div>
			{:else}
				<p class="text-muted-foreground">Ringkasan MCU belum tersedia.</p>
			{/each}
		</Card.Content>
	</Card.Root>
</div>
