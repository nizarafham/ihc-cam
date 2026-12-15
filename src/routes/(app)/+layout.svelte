<script lang="ts">
	import { resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import type { PageRouteId } from '$app/types';
	import { onMount } from 'svelte';
	import BandageIcon from '@lucide/svelte/icons/bandage';
	import Building2Icon from '@lucide/svelte/icons/building-2';
	import CalendarClockIcon from '@lucide/svelte/icons/calendar-clock';
	import HistoryIcon from '@lucide/svelte/icons/history';
	import HouseIcon from '@lucide/svelte/icons/house';
	import IdCardIcon from '@lucide/svelte/icons/id-card';
	import ClipboardListIcon from '@lucide/svelte/icons/clipboard-list';
	import PackageIcon from '@lucide/svelte/icons/package';
	import PillIcon from '@lucide/svelte/icons/pill';
	import ScrollTextIcon from '@lucide/svelte/icons/scroll-text';
	import StethoscopeIcon from '@lucide/svelte/icons/stethoscope';
	import TruckIcon from '@lucide/svelte/icons/truck';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import UsersIcon from '@lucide/svelte/icons/users';
	import logo from '#lib/assets/logo-ihc-putih-kecil.png';
	import ConfirmDialog from '#lib/components/shared/confirm-dialog.svelte';
	import SidebarAutoClose from '#lib/components/shared/sidebar-auto-close.svelte';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import UserMenu from '#lib/features/account/components/user-menu.svelte';
	import { ROLE, ROLES_MANAGING_USERS, type Role } from '#lib/features/account/constants.ts';
	import { CATALOG_MANAGER_ROLES } from '#lib/features/catalog/constants.ts';
	import { STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
	import NotificationBell from '#lib/features/notification/components/notification-bell.svelte';
	import WaitingNotice from '#lib/features/notification/components/waiting-notice.svelte';
	import { badgeText, bellTotal, waitingOnRoute } from '#lib/features/notification/summary.ts';
	import { fetchSummary, refreshRegularly } from '#lib/features/notification/watch.ts';
	import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
	import { PIC_ROLES } from '#lib/features/pic/constants.ts';
	import { PROCEDURE_MANAGER_ROLES } from '#lib/features/procedure/constants.ts';
	import { RECEIPT_VIEWER_ROLES } from '#lib/features/purchasing/constants.ts';
	import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
	import { RETURN_VIEWER_ROLES } from '#lib/features/stock-return/constants.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Menu hanya disaring untuk tampilan. Akses dicek ulang di server setiap halaman.
	const NAV = [
		{ route: '/(app)', label: 'Beranda', icon: HouseIcon, roles: null },
		{
			route: '/(app)/kunjungan',
			label: 'Kunjungan',
			icon: StethoscopeIcon,
			roles: RECORD_VIEWER_ROLES
		},
		{
			route: '/(app)/kunjungan/riwayat',
			label: 'Riwayat Kunjungan',
			icon: HistoryIcon,
			roles: RECORD_VIEWER_ROLES
		},
		{
			route: '/(app)/kunjungan/follow-up',
			label: 'Jadwal Kontrol',
			icon: CalendarClockIcon,
			roles: RECORD_VIEWER_ROLES
		},
		{ route: '/(app)/pic/karyawan', label: 'Karyawan', icon: IdCardIcon, roles: PIC_ROLES },
		{
			route: '/(app)/pic/kunjungan',
			label: 'Kunjungan IHC',
			icon: StethoscopeIcon,
			roles: PIC_ROLES
		},
		{ route: '/(app)/obat', label: 'Obat dan BHP', icon: PillIcon, roles: CATALOG_MANAGER_ROLES },
		{
			route: '/(app)/tindakan',
			label: 'Tindakan',
			icon: BandageIcon,
			roles: PROCEDURE_MANAGER_ROLES
		},
		{ route: '/(app)/stok', label: 'Stok', icon: PackageIcon, roles: STOCK_VIEWER_ROLES },
		{
			route: '/(app)/stok/permintaan',
			label: 'Permintaan Stok',
			icon: ClipboardListIcon,
			roles: REQUEST_VIEWER_ROLES
		},
		{
			route: '/(app)/stok/retur',
			label: 'Retur Stok',
			icon: Undo2Icon,
			roles: RETURN_VIEWER_ROLES
		},
		{
			route: '/(app)/stok/penerimaan',
			label: 'Penerimaan Barang',
			icon: TruckIcon,
			roles: RECEIPT_VIEWER_ROLES
		},
		{
			route: '/(app)/admin/pengguna',
			label: 'Pengguna',
			icon: UsersIcon,
			roles: ROLES_MANAGING_USERS
		},
		{
			route: '/(app)/admin/ihc',
			label: 'IHC',
			icon: Building2Icon,
			roles: [ROLE.SUPERADMIN]
		},
		{
			route: '/(app)/admin/audit',
			label: 'Audit Log',
			icon: ScrollTextIcon,
			roles: [ROLE.SUPERADMIN]
		}
	] satisfies { route: PageRouteId; label: string; icon: unknown; roles: readonly Role[] | null }[];

	const visibleNav = $derived(
		NAV.filter((item) => !item.roles || item.roles.some((role) => data.roles.includes(role)))
	);

	// Menu aktif = rute menu terpanjang yang menjadi awalan rute saat ini (/stok vs /stok/permintaan).
	const activeRoute = $derived.by(() => {
		const current = page.route.id ?? '';
		const matches = NAV.map((item) => item.route).filter(
			(route) => current === route || (route !== '/(app)' && current.startsWith(`${route}/`))
		);
		return matches.sort((a, b) => b.length - a.length)[0];
	});

	// Dari load, lalu ditimpa hasil penyegaran berkala sampai load berjalan lagi.
	let notificationSummary = $derived(data.notificationSummary);

	async function refreshNotifications() {
		notificationSummary = (await fetchSummary()) ?? notificationSummary;
	}

	onMount(() => refreshRegularly(refreshNotifications));
	afterNavigate(({ type }) => {
		if (type !== 'enter') void refreshNotifications();
	});
</script>

<Sidebar.Provider>
	<SidebarAutoClose />
	<Sidebar.Root>
		<Sidebar.Header>
			<a href={resolve('/(app)')} class="flex flex-col items-center gap-1 py-2">
				<img src={logo} alt="" class="size-12" />
				<span class="text-sm font-semibold tracking-wide">IHC CAM</span>
			</a>
		</Sidebar.Header>
		<Sidebar.Content>
			<Sidebar.Group>
				<Sidebar.GroupContent>
					<Sidebar.Menu>
						{#each visibleNav as item (item.route)}
							{@const waiting = waitingOnRoute(notificationSummary.waiting, item.route)}
							<Sidebar.MenuItem>
								<Sidebar.MenuButton
									isActive={item.route === activeRoute}
									class="group-has-data-[sidebar=menu-badge]/menu-item:pr-10 data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground"
								>
									{#snippet child({ props })}
										<a href={resolve(item.route)} {...props}>
											<item.icon />
											<span>{item.label}</span>
										</a>
									{/snippet}
								</Sidebar.MenuButton>
								{#if waiting > 0}
									<Sidebar.MenuBadge
										class="rounded-full bg-destructive text-background peer-hover/menu-button:text-background peer-data-active/menu-button:text-background"
									>
										{badgeText(waiting)}
										<span class="sr-only">menunggu tindakan</span>
									</Sidebar.MenuBadge>
								{/if}
							</Sidebar.MenuItem>
						{/each}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>
		</Sidebar.Content>
	</Sidebar.Root>
	<!-- min-w-0: tabel yang lebar menggulung di dalam tabelnya, bukan menggeser seluruh halaman. -->
	<Sidebar.Inset class="min-w-0">
		<header class="flex h-12 items-center gap-2 border-b px-4 print:hidden">
			<Sidebar.Trigger />
			<div class="ml-auto flex items-center gap-1">
				<NotificationBell total={bellTotal(notificationSummary)} />
				<UserMenu name={data.user.name} email={data.user.email} />
			</div>
		</header>
		{#if navigating.to}
			<div class="h-1 w-full animate-pulse bg-primary" role="status" aria-label="Memuat"></div>
		{/if}
		<main class="flex-1 p-6 print:p-0">
			<div class="mx-auto w-full max-w-7xl space-y-4">
				<WaitingNotice waiting={notificationSummary.waiting} />
				{@render children()}
			</div>
		</main>
	</Sidebar.Inset>
</Sidebar.Provider>
<ConfirmDialog />
