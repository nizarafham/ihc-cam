<script lang="ts">
	import { resolve } from '$app/paths';
	import { onDestroy } from 'svelte';
	import { toast } from 'svelte-sonner';
	import * as Command from '#lib/components/ui/command/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { formatCalendarDate } from '#lib/format.ts';
	import type { VisitPatient } from '../visit-patient.ts';
	import VisitPatientList from './visit-patient-list.svelte';

	const LABEL = 'NIK atau nama';
	const MIN_LENGTH = 2;
	const DELAY_MS = 300;

	let search = $state('');
	// null berarti dropdown tertutup.
	let found = $state.raw<{ search: string; patients: VisitPatient[] } | null>(null);
	let selected = $state.raw<VisitPatient | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let request: AbortController | undefined;

	function cancelSearch() {
		clearTimeout(timer);
		request?.abort();
	}

	function close() {
		cancelSearch();
		found = null;
	}

	// Server baru dipanggil setelah petugas berhenti mengetik, bukan di setiap huruf.
	function onInput(event: Event & { currentTarget: HTMLInputElement }) {
		cancelSearch();
		// Pasien lama tidak boleh tertinggal saat petugas mencari orang lain.
		selected = null;
		const text = event.currentTarget.value.trim();
		if (text.length < MIN_LENGTH) found = null;
		else timer = setTimeout(() => void load(text), DELAY_MS);
	}

	async function load(text: string) {
		const { signal } = (request = new AbortController());
		const url = `${resolve('/(app)/kunjungan/baru/cari')}?cari=${encodeURIComponent(text)}`;
		try {
			const response = await fetch(url, { signal });
			// Sesi yang habis dijawab dengan pengalihan ke halaman login.
			if (!response.ok || response.redirected) throw new Error('Pencarian pasien gagal');
			found = { search: text, patients: (await response.json()) as VisitPatient[] };
		} catch {
			if (!signal.aborted) toast.error('Pencarian gagal. Muat ulang halaman, lalu coba lagi.');
		}
	}

	function choose(patient: VisitPatient) {
		close();
		search = patient.name;
		selected = patient;
	}

	onDestroy(cancelSearch);
</script>

<div class="space-y-2">
	<Label for="cari">{LABEL}</Label>
	<!-- Command membaca nama isian dari prop label, bukan dari Label di atas. -->
	<Command.Root
		label={LABEL}
		shouldFilter={false}
		class="relative overflow-visible bg-transparent p-0"
	>
		<Command.Input
			id="cari"
			placeholder="Ketik NIK atau nama pasien"
			bind:value={search}
			oninput={onInput}
			onblur={close}
			onkeydown={(event: KeyboardEvent) => event.key === 'Escape' && close()}
		/>
		{#if found}
			<!-- Klik di daftar tidak boleh memindahkan fokus, karena dropdown tertutup saat fokus hilang. -->
			<Command.List
				class="absolute inset-x-0 top-full z-10 mt-1 rounded-md border bg-popover p-1 shadow-md"
				onmousedown={(event: MouseEvent) => event.preventDefault()}
			>
				{#each found.patients as patient (patient.id)}
					<Command.Item value={String(patient.id)} onSelect={() => choose(patient)}>
						<div>
							<p class="font-medium">{patient.name}</p>
							<p class="text-xs text-muted-foreground">
								{patient.employeeNumber ?? 'Tanpa NIK'} · lahir
								{formatCalendarDate(patient.birthDate)} · {patient.clinicName}
							</p>
						</div>
					</Command.Item>
				{:else}
					<p class="p-2 text-sm text-muted-foreground">
						Tidak ada data pasien dengan “{found.search}”.
					</p>
				{/each}
			</Command.List>
		{/if}
	</Command.Root>
</div>
{#if selected}
	<VisitPatientList patients={[selected]} />
{/if}
