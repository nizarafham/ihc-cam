import type { Actor } from './authz.ts';

// Pesan di sini tampil ke user: bahasa Indonesia, tanpa detail teknis.
// Tanpa parameter property, supaya file ini bisa dijalankan Node type stripping (script seed).
export class AppError extends Error {
	readonly status: number;
	readonly userMessage: string;

	constructor(status: number, userMessage: string, options?: ErrorOptions) {
		super(userMessage, options);
		this.name = new.target.name;
		this.status = status;
		this.userMessage = userMessage;
	}
}

export class NotFoundError extends AppError {
	constructor(options?: ErrorOptions) {
		super(404, 'Data tidak ditemukan.', options);
	}
}

type DeniedEntity = { entityType: string; entityId: string | number; companyId: string | null };

// Data yang ada, tetapi milik perusahaan lain. User mendapat jawaban yang sama dengan data yang
// tidak ada (ERR-17), sedangkan percobaannya dicatat di audit (D-88).
export class OutOfScopeError extends NotFoundError {
	readonly actor: Actor;
	readonly entity: DeniedEntity;

	constructor(actor: Actor, entity: DeniedEntity) {
		super();
		this.actor = actor;
		this.entity = entity;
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

export class TooManyRequestsError extends AppError {
	constructor(userMessage: string, options?: ErrorOptions) {
		super(429, userMessage, options);
	}
}

export class ExternalServiceError extends AppError {
	constructor(options?: ErrorOptions) {
		super(503, 'Layanan eksternal sedang tidak tersedia. Coba lagi nanti.', options);
	}
}
