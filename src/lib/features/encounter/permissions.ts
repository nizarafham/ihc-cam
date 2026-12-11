import { ROLE, type Role } from '#lib/features/account/constants.ts';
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
	const isDoctor = person.roles.includes(ROLE.DOCTOR);
	const isNurse = person.roles.includes(ROLE.NURSE);
	const isClinical = isDoctor || isNurse;
	const isActive = ACTIVE_STATUSES.includes(status);
	const can = (to: EncounterStatus) => canTransition(status, to, person.roles);

	const isWithDoctor = status === ENCOUNTER_STATUS.WITH_DOCTOR;
	const isExaminingDoctor = isDoctor && doctorId === person.userId;
	const canExamine = isWithDoctor && isExaminingDoctor;
	// Setelah dokter mulai memeriksa, hanya dokter itu yang menyelesaikan (D-67).
	const ownsExam = isWithDoctor ? isExaminingDoctor : doctorId === null;

	return {
		canEditAssessment:
			(status === ENCOUNTER_STATUS.IN_NURSING && isClinical) ||
			(status === ENCOUNTER_STATUS.WAITING_DOCTOR && isDoctor) ||
			canExamine,
		canExamine,
		canSendToDoctor: can(ENCOUNTER_STATUS.WAITING_DOCTOR),
		canStartExam: !isWithDoctor && can(ENCOUNTER_STATUS.WITH_DOCTOR),
		canTakeOver: isWithDoctor && !isExaminingDoctor && can(ENCOUNTER_STATUS.WITH_DOCTOR),
		canReturnToNursing:
			can(ENCOUNTER_STATUS.IN_NURSING) && (status !== ENCOUNTER_STATUS.WITH_DOCTOR || canExamine),
		canObserve: canExamine && can(ENCOUNTER_STATUS.OBSERVATION),
		canFinish: can(ENCOUNTER_STATUS.FINISHED) && ownsExam,
		// Batal berarti pasien pergi sebelum diperiksa (D-61).
		canCancel: can(ENCOUNTER_STATUS.CANCELLED) && doctorId === null,
		// Catatan perkembangan, obat, dan tanda kecelakaan kerja.
		canCare: isActive && isClinical,
		canAddendum: status === ENCOUNTER_STATUS.FINISHED && isClinical,
		canIssueLetter: isExaminingDoctor && (isActive || status === ENCOUNTER_STATUS.FINISHED)
	};
}
