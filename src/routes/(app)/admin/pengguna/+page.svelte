<script lang="ts">
	import { resolve } from '$app/paths';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/shared/empty-state.svelte';
	import FilterMenu from '#lib/components/shared/filter-menu.svelte';
	import FilterSearch from '#lib/components/shared/filter-search.svelte';
	import ListPagination from '#lib/components/shared/list-pagination.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { ROLE_LABEL } from '#lib/features/account/constants.ts';
	import { SORT_BY } from '#lib/list-query.ts';
	import { rowNumber } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Pengguna · IHC</title>
</svelte:head>

<div class="space-y-4">
	<PageHeader title="Pengguna">
		<Button href={resolve('/(app)/admin/pengguna/baru')}>
			<PlusIcon />
			Tambah Pengguna
		</Button>
		<FilterMenu fields={['cari']}>
			<FilterSearch label="Nama atau email" />
		</FilterMenu>
	</PageHeader>

	{#if data.total === 0}
		<EmptyState title="Belum ada pengguna" />
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<SortHead label="No." by={SORT_BY.NUMBER} sort={data.paging.sort} />
					<Table.Head>Nama</Table.Head>
					<Table.Head>Email</Table.Head>
					<Table.Head>Akses</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head>Aksi</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.users as user, index (user.id)}
					<Table.Row>
						<Table.Cell>{rowNumber(index, data.total, data.paging)}</Table.Cell>
						<Table.Cell class="font-medium">{user.name}</Table.Cell>
						<Table.Cell>{user.email}</Table.Cell>
						<Table.Cell>
							<div class="flex flex-wrap justify-center gap-1">
								{#each user.access as access (`${access.role}:${access.companyId}`)}
									<Badge variant="secondary">
										{ROLE_LABEL[access.role]}{access.companyName ? ` · ${access.companyName}` : ''}
									</Badge>
								{/each}
							</div>
						</Table.Cell>
						<Table.Cell>
							<Badge variant={user.isActive ? 'outline' : 'destructive'}>
								{user.isActive ? 'Aktif' : 'Nonaktif'}
							</Badge>
						</Table.Cell>
						<Table.Cell>
							<ViewButton href={resolve('/(app)/admin/pengguna/[id]', { id: user.id })} />
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>

		<ListPagination total={data.total} paging={data.paging} />
	{/if}
</div>
