import { fail, redirect } from '@sveltejs/kit';
import { notificationIdSchema } from '#lib/features/notification/schema.ts';
import {
	listNotifications,
	markAllRead,
	openNotification
} from '#lib/features/notification/service.server.ts';
import { listWaitingWork } from '#lib/features/notification/waiting.server.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireActor, requireUser } from '#lib/server/authz.ts';
import { noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireActor(locals);
	const { paging } = readListQuery(url.searchParams, undefined, { allowAll: false });
	const [list, waiting] = await Promise.all([
		listNotifications(actor.userId, paging),
		listWaitingWork(actor)
	]);
	redirectPastLastPage(url, list.total, paging);
	return { ...list, waiting, paging };
};

export const actions: Actions = {
	buka: async ({ request, locals }) => {
		const user = requireUser(locals);
		const input = notificationIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Notifikasi tidak valid.' });

		let href: string;
		try {
			href = await openNotification(user.id, input.data.notificationId);
		} catch (cause) {
			return noticeFailure(cause);
		}
		redirect(303, href);
	},

	bacaSemua: async ({ locals }) => {
		await markAllRead(requireUser(locals).id);
		return { notice: 'Semua notifikasi ditandai dibaca.' };
	}
};
