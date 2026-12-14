<script lang="ts">
	import { resolve } from '$app/paths';
	import BanIcon from '@lucide/svelte/icons/ban';
	import PlayIcon from '@lucide/svelte/icons/play';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import DateHead from '#lib/components/shared/date-head.svelte';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import ReasonDialog from '#lib/components/shared/reason-dialog.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import StatusBadge from '#lib/components/shared/status-badge.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
	import { formatCalendarDate } from '#lib/format.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const canManage = $derived(CLINICAL_ROLES.some((role) => data.roles.includes(role)));
	const sort = $derived(data.paging.sort);
	const startAction = `${resolve('/(app)/kunjungan/baru')}?/mulai`;
</script>

<svelte:head>
	<title>Jadwal Kontrol · IHC</title>
</svelte:head>

<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Jadwal Kontrol">
		<ExportButtons report={REPORT.FOLLOW_UP} total={data.total} />
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Tidak ada jadwal kontrol" />
	{:else}
		<ListTable total={data.total} paging={data.paging}>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} {sort} />
					<DateHead label="Tanggal kontrol" {sort} />
					<Table.Head>Pasien</Table.Head>
					<Table.Head>IHC</Table.Head>
					<Table.Head>Kunjungan asal</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.followUps as followUp, index (followUp.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell>
							<p>{formatCalendarDate(followUp.dueOn)}</p>
							{#if followUp.dueOn < data.today}
								<StatusBadge tone="danger">Lewat tanggal</StatusBadge>
							{/if}
						</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{followUp.patientName}</p>
							<p class="text-xs text-muted-foreground">{followUp.employeeNumber ?? 'Tanpa NIK'}</p>
						</Table.Cell>
						<Table.Cell>{followUp.clinicName}</Table.Cell>
						<Table.Cell class="font-mono text-sm">{followUp.encounterNumber}</Table.Cell>
						<Table.Cell>
							<div class="flex flex-wrap justify-center gap-2">
								<ViewButton
									href={resolve('/(app)/kunjungan/pasien/[id]', { id: String(followUp.patientId) })}
									label="Lihat pasien"
								/>
								<ViewButton
									href={resolve('/(app)/kunjungan/[nomor]', { nomor: followUp.encounterNumber })}
									label="Lihat kunjungan"
								/>
								{#if canManage}
									<ActionButton
										action={startAction}
										confirm={{ title: `Mulai kontrol ${followUp.patientName}?`, label: 'Mulai' }}
										redirectText="Kunjungan dimulai."
										fields={{ patientId: followUp.patientId, followUpId: followUp.id }}
										size="sm"
									>
										<PlayIcon />
										Mulai kontrol
									</ActionButton>
									<ReasonDialog
										label="Batalkan"
										icon={BanIcon}
										title="Batalkan jadwal kontrol"
										description="Jadwal kontrol {followUp.patientName} akan ditutup."
										action="?/batalkan"
										fields={{ followUpId: followUp.id }}
										size="sm"
									/>
								{/if}
							</div>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
