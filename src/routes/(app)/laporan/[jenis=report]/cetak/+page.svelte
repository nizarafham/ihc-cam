<script lang="ts">
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import BackButton from '#lib/components/shared/back-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatDateTime, formatNumber } from '#lib/format.ts';
	import type { ReportCell } from '#lib/report.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const report = $derived(data.report);
	const summary = $derived([
		{ label: 'Halaman', value: report.pageText },
		{ label: 'Jumlah data', value: formatNumber(report.total) },
		...report.filters
	]);

	function cellText(cell: ReportCell) {
		if (cell === null || cell === '') return '-';
		return typeof cell === 'number' ? formatNumber(cell) : cell;
	}

	// Dibuka dari tombol PDF di daftar, jadi dialog cetak langsung muncul.
	$effect(() => {
		window.print();
	});
</script>

<svelte:head>
	<title>Cetak {report.title} · IHC</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-2 print:hidden">
		<BackButton href={data.listHref} label={report.title} />
		<Button variant="secondary" onclick={() => window.print()}>
			<PrinterIcon />
			PDF
		</Button>
	</div>

	<div class="space-y-1">
		<h1 class="text-2xl font-semibold">{report.title}</h1>
		<p class="text-sm">Dicetak {formatDateTime(data.printedAt)}</p>
	</div>

	<dl class="grid gap-4 text-sm sm:grid-cols-3 print:grid-cols-3">
		{#each summary as item (item.label)}
			<div>
				<dt class="text-muted-foreground">{item.label}</dt>
				<dd class="font-medium">{item.value}</dd>
			</div>
		{/each}
	</dl>

	<Table.Root class="print:text-xs">
		<Table.Header>
			<Table.Row>
				{#each report.headers as header (header)}
					<Table.Head>{header}</Table.Head>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each report.rows as row, index (index)}
				<Table.Row>
					{#each row as cell, column (column)}
						<Table.Cell class="whitespace-normal">{cellText(cell)}</Table.Cell>
					{/each}
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
