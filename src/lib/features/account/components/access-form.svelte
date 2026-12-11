<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperValidated } from 'sveltekit-superforms';
	import { zod4Client } from 'sveltekit-superforms/adapters';
	import { actionForm } from '#lib/components/shared/action-form.ts';
	import * as Form from '#lib/components/ui/form/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { ROLE_LABEL, ROLE_SCOPE_KIND, SCOPE_KIND, type Role } from '../constants.ts';
	import { accessSchema, type AccessInput } from '../schema.ts';

	type Props = {
		data: SuperValidated<AccessInput>;
		roles: Role[];
		companies: { companyId: string; companyName: string }[];
		onDone: () => void;
	};

	let { data, roles, companies, onDone }: Props = $props();

	const form = actionForm(
		untrack(() => data),
		{
			validators: zod4Client(accessSchema),
			confirm: { title: 'Beri akses ini?', label: 'Beri akses' },
			onDone: () => onDone()
		}
	);
	const { form: formData, enhance, submitting } = form;

	const needsCompany = $derived(ROLE_SCOPE_KIND[$formData.role] === SCOPE_KIND.COMPANY);
	const companyLabel = $derived(
		companies.find((company) => company.companyId === $formData.companyId)?.companyName ??
			'Pilih perusahaan'
	);
</script>

<form method="POST" action="?/beriAkses" class="space-y-4" use:enhance>
	<Form.Field {form} name="role">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Role</Form.Label>
				<Select.Root
					type="single"
					name={props.name}
					value={$formData.role}
					onValueChange={(value) => ($formData.role = value as Role)}
				>
					<Select.Trigger {...props} class="w-full">
						{ROLE_LABEL[$formData.role]}
					</Select.Trigger>
					<Select.Content>
						{#each roles as role (role)}
							<Select.Item value={role} label={ROLE_LABEL[role]} />
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	{#if needsCompany}
		<Form.Field {form} name="companyId">
			<Form.Control>
				{#snippet children({ props })}
					<Form.Label>Perusahaan</Form.Label>
					<Select.Root type="single" name={props.name} bind:value={$formData.companyId}>
						<Select.Trigger {...props} class="w-full">{companyLabel}</Select.Trigger>
						<Select.Content>
							{#each companies as company (company.companyId)}
								<Select.Item value={company.companyId} label={company.companyName} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Form.Control>
			<Form.FieldErrors />
		</Form.Field>
	{/if}
	<Form.Button disabled={$submitting}>{$submitting ? 'Menyimpan...' : 'Simpan'}</Form.Button>
</form>
