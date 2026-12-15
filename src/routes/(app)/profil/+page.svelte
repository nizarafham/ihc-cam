<script lang="ts">
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import ChangePasswordForm from '#lib/features/account/components/change-password-form.svelte';
	import { ROLE_LABEL } from '#lib/features/account/constants.ts';
	import { formatDateTime } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let sort = $state.raw(DEFAULT_SORT);
	const accessRows = $derived(numberRows(data.access, sort));
</script>

<svelte:head>
	<title>Profil · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader title="Profil" />

	<Card.Root>
		<Card.Header>
			<Card.Title>Akun</Card.Title>
			<Card.Action>
				<FormDialog label="Ganti password" icon={KeyRoundIcon} title="Ganti password" size="sm">
					{#snippet children(close)}
						<ChangePasswordForm data={data.passwordForm} onDone={close} />
					{/snippet}
				</FormDialog>
			</Card.Action>
		</Card.Header>
		<Card.Content>
			<dl class="grid gap-4 text-sm sm:grid-cols-3">
				<div>
					<dt class="text-muted-foreground">Nama</dt>
					<dd class="font-medium">{data.user.name}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Email</dt>
					<dd class="break-all">{data.user.email}</dd>
				</div>
				<div>
					<dt class="text-muted-foreground">Dibuat</dt>
					<dd>{formatDateTime(data.user.createdAt)}</dd>
				</div>
			</dl>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Akses</Card.Title>
		</Card.Header>
		<Card.Content>
			{#if data.access.length === 0}
				<p class="text-sm text-muted-foreground">Belum ada akses.</p>
			{:else}
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<SortHead
								label="No."
								by={SORT_BY.NUMBER}
								{sort}
								onSort={(next: Sort) => (sort = next)}
							/>
							<Table.Head>Role</Table.Head>
							<Table.Head>Perusahaan</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each accessRows as { row: access, no } (`${access.role}:${access.companyId}`)}
							<Table.Row>
								<Table.Cell>{no}</Table.Cell>
								<Table.Cell>{ROLE_LABEL[access.role]}</Table.Cell>
								<Table.Cell>{access.companyName ?? 'Semua'}</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
