import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { getGrantsForUser } from '#lib/features/account/service.server.ts';
import { auth } from '#lib/server/auth.ts';
import { log } from '#lib/server/log.ts';
// Dimuat saat start supaya MEDICALCITRA_MODE=live tanpa URL atau kunci langsung gagal.
import '#lib/integrations/medicalcitra/index.server.ts';

const handleSession: Handle = async ({ event, resolve }) => {
	event.locals.requestId = crypto.randomUUID();
	event.locals.grants = [];

	const session = await auth.api.getSession({ headers: event.request.headers });
	if (session?.user.isActive) {
		event.locals.session = session.session;
		event.locals.user = {
			id: session.user.id,
			name: session.user.name,
			email: session.user.email,
			isActive: session.user.isActive
		};
		event.locals.grants = await getGrantsForUser(session.user.id);
	}

	// Endpoint /api/auth milik Better Auth sengaja tidak dibuka: login dan ganti password hanya lewat
	// form action, supaya batas percobaan dan audit tidak bisa dilewati (D-85).
	return resolve(event);
};

// Hanya cek login. Role dan scope dicek di setiap load, action, dan endpoint.
const requireLogin: Handle = ({ event, resolve }) => {
	const isAppRoute = event.route.id?.startsWith('/(app)') ?? false;
	if (isAppRoute && !event.locals.user) {
		return new Response(null, { status: 303, headers: { location: '/login' } });
	}
	return resolve(event);
};

export const handle = sequence(handleSession, requireLogin);

export const handleError: HandleServerError = (input) => {
	// Error dari error() sudah berisi pesan untuk user; dibiarkan apa adanya.
	if (input.kind === 'app') return;
	if (input.kind === 'framework' && input.error.status === 404) {
		return { message: 'Halaman tidak ditemukan.' };
	}
	log('error', 'Unhandled server error', {
		kind: input.kind,
		error: input.error,
		route: input.event.route.id,
		requestId: input.event.locals.requestId
	});
	return { message: 'Terjadi kesalahan pada server. Coba lagi nanti.' };
};
