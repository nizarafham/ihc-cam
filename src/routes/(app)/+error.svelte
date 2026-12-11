<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
</script>

<Empty.Root>
	<Empty.Header>
		<Empty.Title>{page.status === 404 ? 'Tidak ditemukan' : 'Terjadi masalah'}</Empty.Title>
		<Empty.Description>{page.error?.message}</Empty.Description>
	</Empty.Header>
	<Empty.Content>
		<Button href="/" variant="secondary">Kembali ke beranda</Button>
	</Empty.Content>
</Empty.Root>
