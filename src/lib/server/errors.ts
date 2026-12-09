import { error } from '@sveltejs/kit';

// Pesan di sini tampil ke user: bahasa Indonesia, tanpa detail teknis.
export class AppError extends Error {
	constructor(
		readonly status: number,
		readonly userMessage: string,
		options?: ErrorOptions
	) {
		super(userMessage, options);
		this.name = new.target.name;
	}
}

export class NotFoundError extends AppError {
	constructor(options?: ErrorOptions) {
		super(404, 'Data tidak ditemukan.', options);
	}
}

export class ForbiddenError extends AppError {
	constructor(options?: ErrorOptions) {
		super(403, 'Anda tidak memiliki akses ke halaman ini.', options);
	}
}

export class ValidationError extends AppError {
	constructor(userMessage: string, options?: ErrorOptions) {
		super(400, userMessage, options);
	}
}

export class ConflictError extends AppError {
	constructor(userMessage: string, options?: ErrorOptions) {
		super(409, userMessage, options);
	}
}

export class ExternalServiceError extends AppError {
	constructor(options?: ErrorOptions) {
		super(503, 'Layanan eksternal sedang tidak tersedia. Coba lagi nanti.', options);
	}
}

// SvelteKit hanya membaca status dari HttpError; error lain menjadi 500.
export async function withHttpErrors<T>(run: () => Promise<T>): Promise<T> {
	try {
		return await run();
	} catch (cause) {
		if (cause instanceof AppError) error(cause.status, cause.userMessage);
		throw cause;
	}
}
