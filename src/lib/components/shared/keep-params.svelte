<script lang="ts">
	import { page } from '$app/state';

	// Form GET mengganti seluruh query, jadi parameter URL lain dikirim ulang sebagai input tersembunyi.
	let { except }: { except: readonly string[] } = $props();

	const kept = $derived(
		Object.entries(Object.fromEntries(page.url.searchParams)).filter(
			([name, value]) => value !== '' && !except.includes(name)
		)
	);
</script>

{#each kept as [name, value] (name)}
	<input type="hidden" {name} {value} />
{/each}
