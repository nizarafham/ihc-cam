<script lang="ts">
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import ExportButtons from '#lib/components/shared/export-buttons.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import FilterSelect from '#lib/components/shared/filter-select.svelte';
	import ListTable from '#lib/components/shared/list-table.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import WorkStatusBadge from '#lib/features/encounter/components/work-status-badge.svelte';
	import { formatCalendarDate } from '#lib/format.ts';
	import { REPORT } from '#lib/report.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const companyOptions = $derived(
		data.companies.map((row) => ({ value: row.companyId, label: row.companyName }))
	);

	function detailHref(employee: { registrationId: string; employeeNumber: string }) {
		const path = resolve('/(app)/pic/karyawan/[id]', { id: employee.registrationId });
		const company = data.company ? `&perusahaan=${encodeURIComponent(data.company.companyId)}` : '';
		return `${path}?nik=${encodeURIComponent(employee.employeeNumber)}${company}`;
	}
</script>

<svelte:head>
	<title>Karyawan · IHC</title>
</svelte:head>

<!-- Tanpa preload: membuka riwayat MCU tercatat di audit, jadi hover tidak boleh memuatnya. -->
<div class="space-y-4" data-sveltekit-preload-data="false">
	<PageHeader title="Karyawan" subtitle={data.company?.companyName}>
		<ExportButtons report={REPORT.PIC_EMPLOYEES} total={data.result?.total ?? 0} />
		<FilterMenu fields={data.companies.length > 1 ? ['perusahaan', 'cari'] : ['cari']}>
			{#if data.companies.length > 1}
				<FilterSelect
					name="perusahaan"
					label="Perusahaan"
					options={companyOptions}
					selected={data.company?.companyId}
				/>
			{/if}
			<FilterSearch label="NIK atau nama" />
		</FilterMenu>
	</PageHeader>

	{#if !data.company}
		<EmptyState title="Akun Anda belum terhubung ke perusahaan" />
	{:else if !data.result}
		<Empty.Root>
			<Empty.Header>
				<Empty.Title>Data karyawan belum tersedia</Empty.Title>
				<Empty.Description>
					Layanan MCU sedang tidak bisa dihubungi. Coba lagi nanti.
				</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else if data.result.total === 0}
		<EmptyState title="Belum ada data karyawan" />
	{:else}
		{@const { employees, total } = data.result}
		<ListTable {total} paging={data.paging} allowAll={false}>
			<Table.Header>
				<Table.Row>
					<Table.Head>No.</Table.Head>
					<Table.Head>Karyawan</Table.Head>
					<Table.Head>MCU terakhir</Table.Head>
					<Table.Head>Status kerja</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each employees as employee, index (employee.registrationId)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, total, data.paging)}</Table.Cell>
						<Table.Cell>
							<p class="font-medium">{employee.name}</p>
							<p class="text-xs text-muted-foreground">
								{employee.employeeNumber}{employee.department ? ` · ${employee.department}` : ''}
							</p>
						</Table.Cell>
						<Table.Cell>
							{employee.latestMcu ? formatCalendarDate(employee.latestMcu.mcuDate) : 'Belum ada'}
						</Table.Cell>
						<Table.Cell>
							{#if employee.latestMcu}
								<WorkStatusBadge status={employee.latestMcu.workStatus} />
							{:else}
								-
							{/if}
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={detailHref(employee)} label="Riwayat MCU" />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</ListTable>
	{/if}
</div>
