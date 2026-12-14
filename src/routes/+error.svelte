<script lang="ts">
	import ErrorView from '#lib/components/shared/error-view.svelte';
</script>

<!-- Alamat yang tidak dikenal tidak masuk layout aplikasi, jadi tampil tanpa sidebar. -->
<main class="flex min-h-svh items-center justify-center p-6">
	<ErrorView />
</main>
