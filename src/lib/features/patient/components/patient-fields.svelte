<script lang="ts">
	import { untrack } from 'svelte';
	import type { SuperForm } from 'sveltekit-superforms';
	import * as Form from '#lib/components/ui/form/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { SEX, SEX_LABEL, type Sex } from '../constants.ts';
	import type { PatientInput } from '../schema.ts';

	let { form }: { form: SuperForm<PatientInput> } = $props();
	// Instance superForm dibuat sekali oleh halaman dan tidak pernah diganti.
	const { form: formData } = untrack(() => form);

	const SEXES = [SEX.MALE, SEX.FEMALE];
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<Form.Field {form} name="employeeNumber">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>NIK karyawan</Form.Label>
				<Input
					{...props}
					bind:value={$formData.employeeNumber}
					placeholder="Kosongkan untuk tamu"
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="name">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nama</Form.Label>
				<Input
					{...props}
					bind:value={
						() => $formData.name, (value: string) => ($formData.name = value.toUpperCase())
					}
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="birthDate">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Tanggal lahir</Form.Label>
				<Input {...props} type="date" bind:value={$formData.birthDate} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="sex">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Jenis kelamin</Form.Label>
				<Select.Root
					type="single"
					name={props.name}
					value={$formData.sex}
					onValueChange={(value: string) => ($formData.sex = value as Sex)}
				>
					<Select.Trigger {...props} class="w-full">
						{$formData.sex ? SEX_LABEL[$formData.sex] : 'Pilih jenis kelamin'}
					</Select.Trigger>
					<Select.Content>
						{#each SEXES as sex (sex)}
							<Select.Item value={sex} label={SEX_LABEL[sex]} />
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="department">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Bagian</Form.Label>
				<Input {...props} bind:value={$formData.department} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="jobTitle">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Jabatan</Form.Label>
				<Input {...props} bind:value={$formData.jobTitle} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="workLocation">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Ruangan kerja</Form.Label>
				<Input {...props} bind:value={$formData.workLocation} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="phone">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Nomor HP</Form.Label>
				<Input {...props} inputmode="tel" bind:value={$formData.phone} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="email">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Email</Form.Label>
				<!-- type="email" menyembunyikan spasi di ujung dari kode, jadi spasinya tidak bisa dihapus. -->
				<Input
					{...props}
					inputmode="email"
					autocapitalize="none"
					bind:value={
						() => $formData.email,
						(value: string) => ($formData.email = value.replace(/\s/g, '').toLowerCase())
					}
				/>
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
	<Form.Field {form} name="address" class="sm:col-span-2">
		<Form.Control>
			{#snippet children({ props })}
				<Form.Label>Alamat</Form.Label>
				<Input {...props} bind:value={$formData.address} />
			{/snippet}
		</Form.Control>
		<Form.FieldErrors />
	</Form.Field>
</div>
