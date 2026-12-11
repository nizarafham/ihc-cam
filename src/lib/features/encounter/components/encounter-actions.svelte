<script lang="ts">
	import type { SuperValidated } from 'sveltekit-superforms';
	import ActionButton from '#lib/components/shared/action-button.svelte';
	import FormDialog from '#lib/components/shared/form-dialog.svelte';
	import ReasonDialog from '#lib/components/shared/reason-dialog.svelte';
	import { ENCOUNTER_STATUS, type EncounterStatus } from '../constants.ts';
	import type { EncounterPermissions } from '../permissions.ts';
	import type { FinishInput } from '../schema.ts';
	import FinishForm from './finish-form.svelte';

	type Props = {
		status: EncounterStatus;
		isWorkAccident: boolean;
		permissions: EncounterPermissions;
		finishForm: SuperValidated<FinishInput> | null;
		// Ada isian asesmen atau SOAP yang belum disimpan.
		hasUnsaved: boolean;
	};

	let { status, isWorkAccident, permissions, finishForm, hasUnsaved }: Props = $props();

	const startLabel = $derived(
		status === ENCOUNTER_STATUS.OBSERVATION ? 'Evaluasi ulang' : 'Mulai periksa'
	);
	const accidentLabel = $derived(
		isWorkAccident ? 'Hapus tanda kecelakaan kerja' : 'Tandai kecelakaan kerja'
	);
</script>

<div class="space-y-2">
	<div class="flex flex-wrap gap-2">
		{#if finishForm}
			<FormDialog
				label="Selesaikan kunjungan"
				title="Selesaikan kunjungan"
				description="Waktu selesai dicatat dan data kunjungan dikunci. Koreksi setelah ini hanya lewat addendum."
				tone="success"
				disabled={hasUnsaved}
			>
				{#snippet children(close)}
					<FinishForm data={finishForm} onDone={close} />
				{/snippet}
			</FormDialog>
		{/if}
		{#if permissions.canSendToDoctor}
			<ActionButton
				action="?/pindah"
				confirm={{ title: 'Kirim pasien ke dokter?', label: 'Kirim' }}
				fields={{ to: ENCOUNTER_STATUS.WAITING_DOCTOR }}
				disabled={hasUnsaved}
			>
				Kirim ke dokter
			</ActionButton>
		{/if}
		{#if permissions.canStartExam}
			<ActionButton
				action="?/pindah"
				confirm={{ title: `${startLabel} pasien ini?`, label: startLabel }}
				fields={{ to: ENCOUNTER_STATUS.WITH_DOCTOR }}
				disabled={hasUnsaved}
			>
				{startLabel}
			</ActionButton>
		{/if}
		{#if permissions.canTakeOver}
			<ActionButton
				action="?/pindah"
				confirm={{ title: 'Ambil alih pemeriksaan ini?', label: 'Ambil alih', tone: 'warning' }}
				fields={{ to: ENCOUNTER_STATUS.WITH_DOCTOR }}
				tone="warning"
			>
				Ambil alih pemeriksaan
			</ActionButton>
		{/if}
		{#if permissions.canObserve}
			<ReasonDialog
				label="Observasi"
				title="Mulai observasi"
				description="Tulis apa yang perlu dipantau selama observasi."
				action="?/pindah"
				fields={{ to: ENCOUNTER_STATUS.OBSERVATION }}
				reasonLabel="Catatan observasi"
				tone="info"
				disabled={hasUnsaved}
			/>
		{/if}
		{#if permissions.canReturnToNursing}
			{#if status === ENCOUNTER_STATUS.WITH_DOCTOR}
				<ReasonDialog
					label="Kembalikan ke perawat"
					title="Kembalikan ke perawat"
					description="Tulis apa yang perlu dibetulkan perawat."
					action="?/pindah"
					fields={{ to: ENCOUNTER_STATUS.IN_NURSING }}
					tone="warning"
					disabled={hasUnsaved}
				/>
			{:else}
				<ActionButton
					action="?/pindah"
					confirm={{
						title: 'Kembalikan pasien ke perawat?',
						label: 'Kembalikan',
						tone: 'warning'
					}}
					fields={{ to: ENCOUNTER_STATUS.IN_NURSING }}
					tone="warning"
					disabled={hasUnsaved}
				>
					Kembalikan ke perawat
				</ActionButton>
			{/if}
		{/if}
		{#if permissions.canCare}
			<ActionButton
				action="?/kecelakaanKerja"
				confirm={{ title: `${accidentLabel}?`, label: 'Ya, ubah', tone: 'warning' }}
				fields={{ isWorkAccident: String(!isWorkAccident) }}
				tone="warning"
			>
				{accidentLabel}
			</ActionButton>
		{/if}
		{#if permissions.canCancel}
			<ReasonDialog
				label="Batalkan kunjungan"
				title="Batalkan kunjungan"
				description="Dipakai jika pasien pergi sebelum ditangani. Kunjungan yang dibatalkan tidak bisa dibuka lagi."
				action="?/pindah"
				fields={{ to: ENCOUNTER_STATUS.CANCELLED }}
			/>
		{/if}
	</div>
	{#if hasUnsaved}
		<p class="text-sm text-muted-foreground">Simpan dulu perubahan asesmen atau SOAP.</p>
	{/if}
</div>
