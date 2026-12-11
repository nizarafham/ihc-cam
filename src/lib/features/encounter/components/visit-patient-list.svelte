<script lang="ts">
	import { resolve } from '$app/paths';
	import PlayIcon from '@lucide/svelte/icons/play';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import ViewButton from '#lib/components/shared/view-button.svelte';
	import { formatCalendarDate } from '#lib/format.ts';

	type Patient = {
		id: number;
		name: string;
		employeeNumber: string | null;
		birthDate: string;
		department: string | null;
		clinicName: string;
		followUp?: { id: number; dueOn: string } | null;
	};

	let { patients }: { patients: Patient[] } = $props();

	const startAction = `${resolve('/(app)/kunjungan/baru')}?/mulai`;
</script>

<ul class="divide-y rounded-lg border text-sm" data-sveltekit-preload-data="false">
	{#each patients as patient (patient.id)}
		<li class="flex flex-wrap items-center justify-between gap-2 p-3">
			<div>
				<p class="font-medium">{patient.name}</p>
				<p class="text-xs text-muted-foreground">
					{patient.employeeNumber ?? 'Tanpa NIK'} · lahir {formatCalendarDate(patient.birthDate)}
					· {patient.department ?? 'Tanpa bagian'} · {patient.clinicName}
				</p>
				{#if patient.followUp}
					<p class="text-xs">Jadwal kontrol {formatCalendarDate(patient.followUp.dueOn)}</p>
				{/if}
			</div>
			<div class="flex flex-wrap gap-2">
				<ViewButton href={resolve('/(app)/kunjungan/pasien/[id]', { id: String(patient.id) })} />
				{#if patient.followUp}
					<ActionButton
						action={startAction}
						confirm={{ title: `Mulai kontrol ${patient.name}?`, label: 'Mulai' }}
						redirectText="Kunjungan dimulai."
						fields={{ patientId: patient.id, followUpId: patient.followUp.id }}
						size="sm"
					>
						<PlayIcon />
						Mulai kontrol
					</ActionButton>
				{/if}
				<ActionButton
					action={startAction}
					confirm={{ title: `Mulai kunjungan ${patient.name}?`, label: 'Mulai' }}
					redirectText="Kunjungan dimulai."
					fields={{ patientId: patient.id }}
					size="sm"
					tone={patient.followUp ? 'info' : 'primary'}
				>
					<PlayIcon />
					Mulai kunjungan
				</ActionButton>
			</div>
		</li>
	{/each}
</ul>
