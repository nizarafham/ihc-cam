import { error, fail } from '@sveltejs/kit';
import { message, type SuperValidated } from 'sveltekit-superforms';
import { recordDeniedAccess } from '#lib/features/audit/service.server.ts';
import { AppError } from './errors.ts';

// Kesalahan yang bisa diperbaiki user: input salah, konflik, atau terlalu banyak percobaan.
const SHOWN_IN_FORM = [400, 409, 429] as const;
type ShownStatus = (typeof SHOWN_IN_FORM)[number];

const isShownInForm = (status: number): status is ShownStatus =>
	(SHOWN_IN_FORM as readonly number[]).includes(status);

// Selain yang di atas menjadi halaman error.
export async function formFailure<T extends Record<string, unknown>>(
	form: SuperValidated<T>,
	cause: unknown
) {
	if (!(cause instanceof AppError)) throw cause;
	await recordDeniedAccess(cause);
	const { status } = cause;
	if (isShownInForm(status)) return message(form, cause.userMessage, { status });
	error(status, cause.userMessage);
}

// Untuk aksi tombol tanpa field (cabut akses, ubah status): pesan ditampilkan sebagai pemberitahuan.
export async function noticeFailure(cause: unknown) {
	if (!(cause instanceof AppError)) throw cause;
	await recordDeniedAccess(cause);
	return fail(cause.status, { notice: cause.userMessage });
}
