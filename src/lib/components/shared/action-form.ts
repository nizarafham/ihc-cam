import { superForm, type FormOptions, type SuperValidated } from 'sveltekit-superforms';
import { toastResult } from './action-toast.ts';
import { askConfirm, type ConfirmRequest } from './confirm.svelte.ts';

type Fields = Record<string, unknown>;
type ActionFormOptions<Out extends Fields, M, In extends Fields> = FormOptions<Out, M, In> & {
	// Fungsi dipakai jika pertanyaannya bergantung pada isi formulir atau tombol yang ditekan.
	confirm: ConfirmRequest | ((data: Out, submitter: HTMLElement | null) => ConfirmRequest);
	// Pemberitahuan jika aksi yang berhasil pindah ke halaman lain.
	redirectText?: string;
	onDone?: () => void;
};

// superForm dengan konfirmasi sebelum dikirim dan pemberitahuan sesudahnya.
// Isian yang belum benar tidak ditanyakan dulu; kesalahannya langsung tampil.
export function actionForm<Out extends Fields, M, In extends Fields>(
	initial: SuperValidated<Out, M, In>,
	{ confirm, redirectText, onDone, ...options }: ActionFormOptions<Out, M, In>
) {
	const form = superForm(initial, {
		...options,
		onSubmit: async ({ cancel, submitter }) => {
			const { valid, data } = await form.validateForm();
			if (!valid) return;
			const request = typeof confirm === 'function' ? confirm(data, submitter) : confirm;
			if (!(await askConfirm(request))) cancel();
		},
		onResult: ({ result }) => toastResult(result, redirectText),
		onUpdated: ({ form: updated }) => {
			if (updated.valid && updated.posted) onDone?.();
		},
		// Sudah tampil lewat onResult. Bawaan superforms melempar ulang errornya.
		onError: () => undefined
	});
	return form;
}
