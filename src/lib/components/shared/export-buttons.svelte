<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FileSpreadsheetIcon from '@lucide/svelte/icons/file-spreadsheet';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { ReportName } from '#lib/report.ts';

	// Tombol Excel dan PDF di judul daftar. Query URL ikut terkirim, jadi isinya sama dengan
	// baris yang sedang tampil (D-81).
	let { report, total }: { report: ReportName; total: number } = $props();

	const excelHref = $derived(
		`${resolve('/(app)/laporan/[jenis=report]/excel', { jenis: report })}${page.url.search}`
	);
	const printHref = $derived(
		`${resolve('/(app)/laporan/[jenis=report]/cetak', { jenis: report })}${page.url.search}`
	);
</script>

{#if total > 0}
	<Button href={excelHref} variant="secondary" download>
		<FileSpreadsheetIcon />
		Excel
	</Button>
	<Button href={printHref} variant="secondary">
		<PrinterIcon />
		PDF
	</Button>
{/if}
