import { ROLE } from '#lib/features/account/constants.ts';
import { grantCoversCompany } from '#lib/features/account/grants.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import { ringkasanClient } from '#lib/integrations/medicalcitra/index.server.ts';
import type { ActingContext, McuHistory } from '#lib/integrations/medicalcitra/types.ts';
import { auditActor } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { AppError } from '#lib/server/errors.ts';
import { log } from '#lib/server/log.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { matchEmployee } from './mcu-match.ts';

const SEARCH_PAGE_SIZE = 100;

const EMPTY_HISTORY: McuHistory = { bmi: null, summaries: [] };

export type McuSubject = {
	patientId: number;
	companyId: string;
	employeeNumber: string | null;
	birthDate: string;
};

// Hanya dokter dan perawat yang scope-nya mencakup perusahaan pasien (D-40).
function actingContext(actor: Actor, companyId: string): ActingContext | null {
	const isStaff = actor.grants.some(
		(grant) => grant.role === ROLE.CLINIC_STAFF && grantCoversCompany(grant, companyId)
	);
	return isStaff ? { userId: actor.userId, role: ROLE.CLINIC_STAFF, companyId } : null;
}

// Ringkasan MCU pasien, terbaru di depan, dengan BMI untuk Dokter/Perawat IHC (D-82). Tidak pernah
// gagal: apa pun masalahnya hasilnya kosong dan halaman menampilkan "Ringkasan MCU belum tersedia"
// (FR-IHC-054, BR-025).
export async function listMcuSummaries(actor: Actor, subject: McuSubject): Promise<McuHistory> {
	const { employeeNumber } = subject;
	const acting = actingContext(actor, subject.companyId);
	if (!acting || !employeeNumber) return EMPTY_HISTORY;

	try {
		const { data: employees } = await ringkasanClient.listEmployees(acting, {
			search: employeeNumber,
			perPage: SEARCH_PAGE_SIZE
		});
		const employee = matchEmployee(employees.items, { ...subject, employeeNumber });
		if (!employee) return EMPTY_HISTORY;

		const { data: history, requestId } = await ringkasanClient.getMcuHistory(
			acting,
			employee.registrationId
		);
		await recordViewOnce({
			...auditActor(actor, { requestId }),
			actorRole: acting.role,
			action: AUDIT_ACTION.MCU_SUMMARY_VIEWED,
			entityType: AUDIT_ENTITY.PATIENT,
			entityId: String(subject.patientId),
			companyId: subject.companyId,
			patientId: String(subject.patientId)
		});
		return history;
	} catch (cause) {
		// AppError dari klien medicalcitra sudah dicatat di klien.
		if (!(cause instanceof AppError)) log('error', 'MCU summary failed', { error: cause });
		return EMPTY_HISTORY;
	}
}
