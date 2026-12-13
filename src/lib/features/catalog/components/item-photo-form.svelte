<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { fileProxy, type SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { PHOTO_CONTENT_TYPES } from '../constants.ts';
	import { compressPhoto } from '../photo-compress.ts';
	import { itemPhotoSchema, type ItemPhotoInput } from '../schema.ts';

	let { data, onDone }: { data: SuperValidated<ItemPhotoInput>; onDone: () => void } = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(itemPhotoSchema),
			confirm: { title: 'Simpan foto ini?', label: 'Simpan' },
			onDone: () => onDone()
		}
	);
	const { enhance, submitting, errors } = form;
	const photo = fileProxy(form, 'photo');

	let compressing = $state(false);
	let preview = $state<{ url: string; sizeKb: number } | null>(null);

	function showPreview(file: File | null) {
		if (preview) URL.revokeObjectURL(preview.url);
		preview = file ? { url: URL.createObjectURL(file), sizeKb: Math.ceil(file.size / 1024) } : null;
	}

	// Foto asli diganti hasil kompres sebelum dikirim, jadi yang diunggah selalu maksimal 200 KB.
	async function compressSelected(event: Event & { currentTarget: HTMLInputElement }) {
		const picked = event.currentTarget.files?.[0];
		if (!picked) return;
		compressing = true;
		try {
			const compressed = await compressPhoto(picked);
			const files = new DataTransfer();
			files.items.add(compressed);
			photo.set(files.files);
			showPreview(compressed);
			$errors.photo = undefined;
		} catch {
			photo.set(new DataTransfer().files);
			showPreview(null);
			$errors.photo = ['File ini tidak bisa dibaca sebagai foto. Coba foto lain.'];
		} finally {
			compressing = false;
		}
	}

	onDestroy(() => showPreview(null));
</script>

<form method="POST" action="?/foto" enctype="multipart/form-data" class="space-y-4" use:enhance>
	<Form.Field {form} name="photo">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Foto</Form.Label>
				<Input
					{...props}
					type="file"
					accept={PHOTO_CONTENT_TYPES.join(',')}
					bind:files={$photo}
					onchange={compressSelected}
				/>
			{/snippet}
		</Form.Control>
		<Form.Description>
			JPG, PNG, atau WebP. Foto dikompres otomatis sampai maksimal 200 KB.
		</Form.Description>
		<Form.FieldErrors />
	</Form.Field>
	{#if compressing}
		<p class="text-sm text-muted-foreground">Mengompres foto...</p>
	{:else if preview}
		<div class="space-y-1">
			<img
				src={preview.url}
				alt="Pratinjau foto"
				class="size-40 rounded-md border object-contain"
			/>
			<p class="text-sm text-muted-foreground">Setelah dikompres: {preview.sizeKb} KB</p>
		</div>
	{/if}
	<Form.Button disabled={$submitting || compressing}>
		{$submitting ? 'Menyimpan...' : 'Simpan'}
	</Form.Button>
</form>
