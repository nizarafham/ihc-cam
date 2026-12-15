import { error } from '@sveltejs/kit';
import { recordDeniedAccess } from '#lib/features/audit/service.server.ts';
import { AppError } from './errors.ts';

// SvelteKit hanya membaca status dari HttpError; error lain menjadi 500.
export async function withHttpErrors<T>(run: () => Promise<T>): Promise<T> {
	try {
		return await run();
	} catch (cause) {
		if (!(cause instanceof AppError)) throw cause;
		await recordDeniedAccess(cause);
		error(cause.status, cause.userMessage);
	}
}
