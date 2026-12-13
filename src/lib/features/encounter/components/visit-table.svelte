<script lang="ts">
	import { resolve } from '$app/paths';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatDateTime, formatDuration } from '#lib/format.ts';
	import { SORT_BY, type Paging } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { EncounterStatus } from '../constants.ts';
	import EncounterStatusBadge from './encounter-status-badge.svelte';
	import OutcomeBadge from './outcome-badge.svelte';

	type Visit = {
		id: number;
		number: string;
		patientName: string;
		employeeNumber: string | null;
		department: string | null;
		clinicName: string;
		status: string;
		isWorkAccident: boolean;
		doctorName: string | null;
		checkedInAt: Date;
		endedAt: Date | null;
		outcome: string | null;
	};

	type Props = { visits: Visit[]; total: number; paging: Paging };

	let { visits, total, paging }: Props = $props();

	const sort = $derived(paging.sort);
</script>

<ListTable {total} {paging}>
	<Table.Header>
		<Table.Row>
			<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
			<Table.Head>Pasien</Table.Head>
			<Table.Head>Klinik</Table.Head>
			<DateHead label="Mulai" {sort} />
			<SortHead label="Selesai" by={SORT_BY.END_DATE} {sort} />
			<Table.Head>Lama di IHC</Table.Head>
			<Table.Head>Hasil</Table.Head>
			<Table.Head>Aksi</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each visits as visit, index (visit.id)}
			<Table.Row>
				<Table.Cell>{rowNumber(index, total, paging)}</Table.Cell>
				<Table.Cell>
					<p class="font-medium">{visit.patientName}</p>
					<p class="text-xs text-muted-foreground">
						{visit.employeeNumber ?? 'Tanpa NIK'}{visit.department ? ` · ${visit.department}` : ''}
					</p>
					{#if visit.isWorkAccident}<StatusBadge tone="danger">Kecelakaan kerja</StatusBadge>{/if}
				</Table.Cell>
				<Table.Cell>{visit.clinicName}</Table.Cell>
				<Table.Cell>{formatDateTime(visit.checkedInAt)}</Table.Cell>
				<Table.Cell>{visit.endedAt ? formatDateTime(visit.endedAt) : '-'}</Table.Cell>
				<Table.Cell>
					{visit.endedAt
						? formatDuration(visit.endedAt.getTime() - visit.checkedInAt.getTime())
						: '-'}
				</Table.Cell>
				<Table.Cell>
					{#if visit.outcome}
						<OutcomeBadge outcome={visit.outcome} />
					{:else}
						<EncounterStatusBadge status={visit.status as EncounterStatus} />
					{/if}
					{#if visit.doctorName}
						<p class="text-xs text-muted-foreground">{visit.doctorName}</p>
					{/if}
				</Table.Cell>
				<Table.Cell>
					<ViewButton href={resolve('/(app)/kunjungan/[nomor]', { nomor: visit.number })} />
				</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</ListTable>
