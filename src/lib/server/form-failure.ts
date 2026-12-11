import { error, fail } from '@sveltejs/kit';
import { message, type SuperValidated } from 'sveltekit-superforms';
import { AppError } from './errors.ts';

// Kesalahan input atau konflik ditampilkan di form; selain itu menjadi halaman error.
export function formFailure<T extends Record<string, unknown>>(
	form: SuperValidated<T>,
	cause: unknown
) {
	if (!(cause instanceof AppError)) throw cause;
	if (cause.status === 400 || cause.status === 409) {
		return message(form, cause.userMessage, { status: cause.status });
	}
	error(cause.status, cause.userMessage);
}

// Untuk aksi tombol tanpa field (cabut akses, ubah status): pesan ditampilkan sebagai pemberitahuan.
export function noticeFailure(cause: unknown) {
	if (!(cause instanceof AppError)) throw cause;
	return fail(cause.status, { notice: cause.userMessage });
}
