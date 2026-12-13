<script lang="ts">
	import { page } from '$app/state';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { LIST_PARAM } from '#lib/list-query.ts';

	let { label, name = LIST_PARAM.SEARCH }: { label: string; name?: string } = $props();

	const id = $props.id();
</script>

<div class="space-y-2">
	<Label for={id}>{label}</Label>
	<Input {id} {name} type="search" value={page.url.searchParams.get(name) ?? ''} />
</div>
