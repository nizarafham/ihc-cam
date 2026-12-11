import type { Session } from 'better-auth';
import type { Grant } from '#lib/features/account/grants.ts';

declare global {
	namespace App {
		type AuthUser = {
			id: string;
			name: string;
			email: string;
			isActive: boolean;
		};

		interface Locals {
			user?: AuthUser;
			session?: Session;
			// Dimuat sekali per request di hooks.server.ts. Kosong untuk tamu.
			grants: Grant[];
			requestId: string;
		}
	}
}

export {};
