import type { ActionResult } from '$app/forms';
import { toast } from 'svelte-sonner';

// Hasil aksi tombol membawa `notice`, hasil superforms membawa `form.message`.
export type ActionData = { notice?: string; form?: { message?: string } };

const INVALID_TEXT = 'Belum tersimpan. Periksa lagi isian Anda.';
const FAILED_TEXT = 'Aksi gagal. Muat ulang halaman, lalu coba lagi.';

// Pemberitahuan di kanan atas untuk setiap hasil aksi: hijau jika berhasil, merah jika gagal.
// `redirectText` dipakai saat aksi yang berhasil pindah ke halaman lain.
export function toastResult(result: ActionResult<ActionData, ActionData>, redirectText?: string) {
	if (result.type === 'error') {
		// Error bawaan browser, misalnya jaringan putus. Jawaban server selalu objek biasa.
		toast.error(result.error instanceof Error ? FAILED_TEXT : result.error.message);
		return;
	}
	if (result.type === 'redirect') {
		// Sesi yang habis juga dijawab redirect, dan itu bukan keberhasilan.
		if (redirectText && !result.location.startsWith('/login')) toast.success(redirectText);
		return;
	}
	const text = result.data?.notice ?? result.data?.form?.message;
	if (result.type === 'failure') toast.error(text ?? INVALID_TEXT);
	else if (text) toast.success(text);
}
