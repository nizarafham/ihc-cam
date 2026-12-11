import { fail } from '@sveltejs/kit';
import { todayInJakarta } from '#lib/dates.ts';
import { cancelFollowUp, listOpenFollowUps } from '#lib/features/encounter/follow-up.server.ts';
import { cancelFollowUpSchema } from '#lib/features/encounter/schema.ts';
import { CLINICAL_ROLES, RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { readListQuery } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const query = readListQuery(url.searchParams);
	const result = await listOpenFollowUps(actor, query);
	redirectPastLastPage(url, result.total, query.paging);
	return { ...result, paging: query.paging, today: todayInJakarta() };
};

export const actions: Actions = {
	batalkan: async ({ request, locals }) => {
		const actor = requireRole(locals, CLINICAL_ROLES);
		const input = cancelFollowUpSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Alasan wajib diisi.' });

		const { followUpId, reason } = input.data;
		try {
			await cancelFollowUp(actor, followUpId, reason, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Jadwal kontrol dibatalkan.' };
	}
};
