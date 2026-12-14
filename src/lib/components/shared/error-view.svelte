<script lang="ts">
	import { page } from '$app/state';
	import notFoundImage from '#lib/assets/ihc-404.jpeg';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

{#if page.status === 404}
	<div class="flex flex-col items-center gap-6 py-6">
		<img
			src={notFoundImage}
			alt="404. Halaman tidak ditemukan. Maaf, halaman yang Anda cari tidak dapat ditemukan atau telah dipindahkan."
			class="w-full max-w-2xl"
		/>
		<Button href="/">Kembali ke beranda</Button>
	</div>
{:else}
	<Empty.Root>
		<Empty.Header>
			<Empty.Title>Terjadi masalah</Empty.Title>
			<Empty.Description>{page.error?.message}</Empty.Description>
		</Empty.Header>
		<Empty.Content>
			<Button href="/" variant="secondary">Kembali ke beranda</Button>
		</Empty.Content>
	</Empty.Root>
{/if}
