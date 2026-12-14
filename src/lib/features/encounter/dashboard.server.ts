// Angka ringkas untuk beranda klinik (FR-IHC-001, D-76). Hanya jumlah, tanpa data pasien.
import { todayInJakarta } from '#lib/dates.ts';
import { companyFilterOf } from '#lib/features/account/grants.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ACTIVE_STATUSES, ENCOUNTER_STATUS, FOLLOW_UP_STATUS } from './constants.ts';
import * as repository from './repository.server.ts';

const ANY_TIME = { from: null, until: null };
const ALL_QUEUE = { companyId: null, triage: null, range: ANY_TIME };

export async function countClinicWork(actor: Actor) {
	const filter = companyFilterOf(actor.grants);
	const scope = { companyIds: filter.all ? null : filter.companyIds };
	const [activeVisits, waitingDoctor, followUpsDue] = await Promise.all([
		repository.countEncountersByStatus(db, {
			...scope,
			...ALL_QUEUE,
			statuses: ACTIVE_STATUSES
		}),
		repository.countEncountersByStatus(db, {
			...scope,
			...ALL_QUEUE,
			statuses: [ENCOUNTER_STATUS.WAITING_DOCTOR]
		}),
		// Kontrol yang jatuh tempo hari ini atau sudah lewat dan belum datang.
		repository.countFollowUps(db, {
			...scope,
			status: FOLLOW_UP_STATUS.SCHEDULED,
			range: { from: null, until: todayInJakarta() }
		})
	]);
	return { activeVisits, waitingDoctor, followUpsDue };
}
