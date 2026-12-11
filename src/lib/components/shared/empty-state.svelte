<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { isFiltered } from '#lib/list-query.ts';

	let { title }: { title: string } = $props();

	const filtered = $derived(isFiltered(page.url.searchParams));
</script>

<Empty.Root>
	<Empty.Header>
		<Empty.Title>{filtered ? 'Tidak ada yang cocok' : title}</Empty.Title>
	</Empty.Header>
	{#if filtered}
		<!-- Filter di kepala kolom ikut hilang saat tabel kosong, jadi harus bisa dihapus dari sini. -->
		<Empty.Content>
			<Button href="?" variant="secondary" size="sm">Hapus filter</Button>
		</Empty.Content>
	{/if}
</Empty.Root>
