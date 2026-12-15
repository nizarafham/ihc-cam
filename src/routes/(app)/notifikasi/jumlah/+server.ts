import { json } from '@sveltejs/kit';
import { getNotificationSummary } from '#lib/features/notification/service.server.ts';
import { requireActor } from '#lib/server/authz.ts';
import type { RequestHandler } from './$types';

// Penyegaran berkala angka lonceng dan menu. Hanya jumlah milik user itu sendiri.
export const GET: RequestHandler = async ({ locals }) => {
	return json(await getNotificationSummary(requireActor(locals)));
};
