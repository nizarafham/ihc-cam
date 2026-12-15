// Kunjungan IHC untuk PIC: tanggal, hasil, dan masa istirahat dari surat sakit saja (D-75).
import { ROLE } from '#lib/features/account/constants.ts';
import { companyFilterOf } from '#lib/features/account/grants.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import { listVisitOutcomes } from '#lib/features/encounter/service.server.ts';
import { listRestPeriods } from '#lib/features/letter/service.server.ts';
import type { ListQuery } from '#lib/list-query.ts';
import { auditActor, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';

// PIC selalu berscope perusahaan; satu catatan audit untuk semua perusahaannya.
export function picCompanyIds(actor: Actor): string[] {
	const filter = companyFilterOf(actor.grants);
	return filter.all ? [] : filter.companyIds.toSorted();
}

export async function listPicVisits(
	actor: Actor,
	query: ListQuery & { search: string },
	context: RequestContext
) {
	const { visits, total } = await listVisitOutcomes(actor, query);
	const rests = await listRestPeriods(visits.map((visit) => visit.id));

	const companyIds = picCompanyIds(actor);
	await recordViewOnce({
		...auditActor(actor, context),
		actorRole: ROLE.PIC,
		action: AUDIT_ACTION.VISIT_LIST_VIEWED,
		entityType: AUDIT_ENTITY.COMPANY,
		entityId: companyIds.join(','),
		companyId: companyIds.length === 1 ? (companyIds[0] ?? null) : null
	});

	return {
		visits: visits.map((visit) => ({ ...visit, rest: rests.get(visit.id) ?? null })),
		total
	};
}
