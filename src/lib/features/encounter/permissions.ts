import type { Role } from '#lib/features/account/constants.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import {
	ACTIVE_STATUSES,
	canTransition,
	ENCOUNTER_STATUS,
	type EncounterStatus
} from './constants.ts';

export type EncounterState = { status: EncounterStatus; doctorId: string | null };

// Role di sini hanya role pelaku yang scope-nya mencakup perusahaan kunjungan (D-40).
export type EncounterPerson = { userId: string; roles: readonly Role[] };

export type EncounterPermissions = ReturnType<typeof encounterPermissions>;

// Satu sumber untuk tombol di layar dan penjaga di server.
export function encounterPermissions(encounter: EncounterState, person: EncounterPerson) {
	const { status, doctorId } = encounter;
	const isClinical = CLINICAL_ROLES.some((role) => person.roles.includes(role));
	const isActive = ACTIVE_STATUSES.includes(status);
	const can = (to: EncounterStatus) => isClinical && canTransition(status, to);

	const isWithDoctor = status === ENCOUNTER_STATUS.WITH_DOCTOR;
	const isExaminer = isClinical && doctorId === person.userId;
	const canExamine = isWithDoctor && isExaminer;

	return {
		canEditAssessment:
			canExamine ||
			(isClinical &&
				(status === ENCOUNTER_STATUS.IN_NURSING || status === ENCOUNTER_STATUS.WAITING_DOCTOR)),
		canExamine,
		canSendToDoctor: can(ENCOUNTER_STATUS.WAITING_DOCTOR),
		canStartExam: !isWithDoctor && can(ENCOUNTER_STATUS.WITH_DOCTOR),
		canTakeOver: isWithDoctor && !isExaminer && can(ENCOUNTER_STATUS.WITH_DOCTOR),
		canReturnToNursing:
			can(ENCOUNTER_STATUS.IN_NURSING) && (status !== ENCOUNTER_STATUS.WITH_DOCTOR || canExamine),
		canObserve: canExamine && can(ENCOUNTER_STATUS.OBSERVATION),
		// Setelah pemeriksaan dimulai, hanya akun pemeriksa yang menyelesaikan (D-67, D-69).
		canFinish: can(ENCOUNTER_STATUS.FINISHED) && (doctorId === null || isExaminer),
		// Batal berarti pasien pergi sebelum diperiksa (D-61).
		canCancel: can(ENCOUNTER_STATUS.CANCELLED) && doctorId === null,
		// Catatan perkembangan, obat, dan tanda kecelakaan kerja.
		canCare: isActive && isClinical,
		canAddendum: status === ENCOUNTER_STATUS.FINISHED && isClinical,
		canIssueLetter: isExaminer && (isActive || status === ENCOUNTER_STATUS.FINISHED)
	};
}
