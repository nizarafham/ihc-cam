<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import type { Paging } from '#lib/list-query.ts';
	import ListPagination from './list-pagination.svelte';
	import PageSize from './page-size.svelte';

	// Tabel daftar: jumlah baris di kiri atas, nomor halaman di kanan bawah.
	// `prefix` untuk daftar kedua dan seterusnya di satu halaman (lihat listParam).
	type Props = {
		total: number;
		paging: Paging;
		prefix?: string;
		allowAll?: boolean;
		children: Snippet;
	};

	let { total, paging, prefix, allowAll = true, children }: Props = $props();
</script>

<div class="space-y-3">
	<PageSize {paging} {prefix} {allowAll} />
	<Table.Root>{@render children()}</Table.Root>
	<ListPagination {total} {paging} {prefix} />
</div>
