<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { useSidebar } from '#lib/components/ui/sidebar/index.js';

	const sidebar = useSidebar();

	// Di HP sidebar menutupi halaman, jadi ditutup begitu user pindah halaman.
	beforeNavigate(() => sidebar.setOpenMobile(false));
</script>
