<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FileSpreadsheetIcon from '@lucide/svelte/icons/file-spreadsheet';
	import PrinterIcon from '@lucide/svelte/icons/printer';
	import { Button } from '#lib/components/ui/button/index.js';
	import { queryHref } from '#lib/list-query.ts';
	import { REPORT_OWNER_PARAM, type ReportName } from '#lib/report.ts';

	// Tombol Excel dan PDF di judul daftar. Query URL ikut terkirim, jadi isinya sama dengan
	// baris yang sedang tampil (D-81). Tabel di halaman detail mengirim id pemiliknya juga.
	let { report, total, ownerId }: { report: ReportName; total: number; ownerId?: number } =
		$props();

	const search = $derived(
		ownerId === undefined
			? page.url.search
			: queryHref(page.url.searchParams, { [REPORT_OWNER_PARAM]: String(ownerId) })
	);
	const excelHref = $derived(
		`${resolve('/(app)/laporan/[jenis=report]/excel', { jenis: report })}${search}`
	);
	const printHref = $derived(
		`${resolve('/(app)/laporan/[jenis=report]/cetak', { jenis: report })}${search}`
	);
</script>

{#if total > 0}
	<Button href={excelHref} variant="secondary" download>
		<FileSpreadsheetIcon />
		Excel
	</Button>
	<!-- Tanpa preload saat kursor lewat: memuat laporan mencatat audit, misalnya unduhan PIC. -->
	<Button href={printHref} variant="secondary" data-sveltekit-preload-data={false}>
		<PrinterIcon />
		PDF
	</Button>
{/if}
