<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import EncounterStatusBadge from '#lib/features/encounter/components/encounter-status-badge.svelte';
	import TriageBadge from '#lib/features/encounter/components/triage-badge.svelte';
	import type { EncounterStatus, Triage } from '#lib/features/encounter/constants.ts';
	import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
	import { formatDateTime, formatDuration } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const REFRESH_MS = 30_000;
	const canStart = $derived(CLINICAL_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);

	$effect(() => {
		const timer = setInterval(() => void invalidate('app:antrean'), REFRESH_MS);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>Kunjungan · IHC</title>
</svelte:head>

<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Kunjungan">
		{#if canStart}
			<Button href={resolve('/(app)/kunjungan/baru')}>
				<PlusIcon />
				Kunjungan Baru
			</Button>
		{/if}
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Tidak ada pasien" />
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<Table.Head>Triase</Table.Head>
					<Table.Head>Pasien</Table.Head>
					<Table.Head>Klinik</Table.Head>
					<Table.Head>Status</Table.Head>
					<DateHead label="Datang" {sort} />
					<Table.Head>Lama di IHC</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.encounters as encounter, index (encounter.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							{#if encounter.triage}
								<TriageBadge triage={encounter.triage as Triage} />
							{:else}
								<span class="text-sm text-muted-foreground">Belum</span>
							{/if}
						</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{encounter.patientName}</p>
							<p class="text-xs text-muted-foreground">
								{encounter.employeeNumber ?? 'Tanpa NIK'}{encounter.department
									? ` · ${encounter.department}`
									: ''}
							</p>
							{#if encounter.isWorkAccident}
								<Badge variant="destructive">Kecelakaan kerja</Badge>
							{/if}
						</Table.Cell>
						<Table.Cell>{encounter.clinicName}</Table.Cell>
						<Table.Cell>
							<EncounterStatusBadge status={encounter.status as EncounterStatus} />
							{#if encounter.doctorName}
								<p class="text-xs text-muted-foreground">{encounter.doctorName}</p>
							{/if}
						</Table.Cell>
						<Table.Cell>{formatDateTime(encounter.checkedInAt)}</Table.Cell>
						<Table.Cell>
							{formatDuration(data.now.getTime() - encounter.checkedInAt.getTime())}
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={resolve('/(app)/kunjungan/[id]', { id: String(encounter.id) })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
