<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import type { Paging } from '#lib/list-query.ts';
	import ListPagination from './list-pagination.svelte';
	import PageSize from './page-size.svelte';

	// Tabel daftar: jumlah baris di kiri atas, nomor halaman di kanan bawah.
	let { total, paging, children }: { total: number; paging: Paging; children: Snippet } = $props();
</script>

<div class="space-y-3">
	<PageSize {paging} />
	<Table.Root>{@render children()}</Table.Root>
	<ListPagination {total} {paging} />
</div>
