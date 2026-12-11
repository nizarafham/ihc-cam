<script lang="ts">
	import { page } from '$app/state';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let { label }: { label: string } = $props();

	const id = $props.id();
</script>

<div class="space-y-2">
	<Label for={id}>{label}</Label>
	<Input {id} name="cari" type="search" value={page.url.searchParams.get('cari') ?? ''} />
</div>
