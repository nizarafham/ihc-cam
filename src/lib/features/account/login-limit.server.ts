// Batas tebak password per email (D-85). Dipakai login dan ganti password.
import { db } from '#lib/server/db/index.ts';
import { TooManyRequestsError } from '#lib/server/errors.ts';
import { LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MINUTES } from './constants.ts';
import * as repository from './repository.server.ts';

// `check` harus melempar error jika password salah.
export async function withLoginLimit<T>(email: string, check: () => Promise<T>): Promise<T> {
	const now = new Date();
	const windowStart = new Date(now.getTime() - LOGIN_WINDOW_MINUTES * 60_000);
	await repository.deleteLoginAttemptsBefore(db, windowStart);
	// Dicatat sebelum password dicek, supaya banyak permintaan serentak tetap terhitung semua.
	const attemptId = await repository.insertLoginAttempt(db, email, now);
	if ((await repository.countLoginAttempts(db, email)) > LOGIN_MAX_ATTEMPTS) {
		// Yang ditolak tidak dihitung, supaya masa tunggunya tidak terus diperpanjang.
		await repository.deleteLoginAttempt(db, attemptId);
		throw new TooManyRequestsError(
			`Terlalu banyak percobaan. Coba lagi ${LOGIN_WINDOW_MINUTES} menit lagi, atau minta Admin IHC mengatur ulang password.`
		);
	}
	const result = await check();
	await repository.deleteLoginAttemptsOf(db, email);
	return result;
}
