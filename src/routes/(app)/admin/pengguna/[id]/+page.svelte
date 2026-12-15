<script lang="ts">
	import { resolve } from '$app/paths';
	import BanIcon from '@lucide/svelte/icons/ban';
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import ActiveBadge from '#lib/components/shared/active-badge.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import PageHeader from '#lib/components/shared/page-header.svelte';
	import SortHead from '#lib/components/shared/sort-head.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import AccessForm from '#lib/features/account/components/access-form.svelte';
	import ResetPasswordForm from '#lib/features/account/components/reset-password-form.svelte';
	import { ROLE_LABEL } from '#lib/features/account/constants.ts';
	import { formatDateTime } from '#lib/format.ts';
	import { DEFAULT_SORT, SORT_BY, type Sort } from '#lib/list-query.ts';
	import { numberRows } from '#lib/table-rows.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let sort = $state.raw(DEFAULT_SORT);
	const accessRows = $derived(numberRows(data.access, sort));

	const toggleLabel = $derived(data.user.isActive ? 'Nonaktifkan akun' : 'Aktifkan akun');
	const toggleTone = $derived(data.user.isActive ? 'danger' : 'success');
</script>

<svelte:head>
	<title>{data.user.name} · Pengguna · IHC</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader
		title={data.user.name}
		subtitle={data.user.email}
		back={{ href: resolve('/(app)/admin/pengguna'), label: 'Pengguna' }}
	/>

	<Card.Root>
		<Card.Header>
			<Card.Title>Status akun</Card.Title>
			<Card.Description>Dibuat {formatDateTime(data.user.createdAt)}</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-wrap items-center gap-4">
			<ActiveBadge isActive={data.user.isActive} />
			{#if data.canManage}
				<ActionButton
					action={data.user.isActive ? '?/nonaktifkan' : '?/aktifkan'}
					confirm={{
						title: `${toggleLabel} ${data.user.name}?`,
						label: toggleLabel,
						tone: toggleTone
					}}
					tone={toggleTone}
					size="sm"
				>
					{toggleLabel}
				</ActionButton>
				<FormDialog
					label="Atur ulang password"
					icon={KeyRoundIcon}
					title="Atur ulang password"
					tone="info"
					size="sm"
				>
					{#snippet children(close)}
						<ResetPasswordForm data={data.passwordForm} userName={data.user.name} onDone={close} />
					{/snippet}
				</FormDialog>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Akses</Card.Title>
			{#if data.roles.length > 0 && data.user.isActive}
				<Card.Action>
					<FormDialog label="Beri akses" icon={KeyRoundIcon} title="Beri akses" size="sm">
						{#snippet children(close)}
							<AccessForm
								data={data.form}
								roles={data.roles}
								companies={data.companies}
								onDone={close}
							/>
						{/snippet}
					</FormDialog>
				</Card.Action>
			{/if}
		</Card.Header>
		<Card.Content>
			{#if data.access.length === 0}
				<p class="text-sm text-muted-foreground">Belum ada akses dalam cakupan Anda.</p>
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
							<Table.Head>Aksi</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each accessRows as { row: access, no } (`${access.role}:${access.companyId}`)}
							<Table.Row>
								<Table.Cell>{no}</Table.Cell>
								<Table.Cell>{ROLE_LABEL[access.role]}</Table.Cell>
								<Table.Cell>{access.companyName ?? 'Semua'}</Table.Cell>
								<Table.Cell>
									{#if data.roles.includes(access.role)}
										<ActionButton
											action="?/cabutAkses"
											confirm={{
												title: `Cabut akses ${ROLE_LABEL[access.role]}?`,
												label: 'Cabut',
												tone: 'danger'
											}}
											fields={{ role: access.role, companyId: access.companyId ?? '' }}
											tone="danger"
											size="sm"
										>
											<BanIcon />
											Cabut
										</ActionButton>
									{/if}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
