import { companyFilterOf, grantCoversCompany } from '#lib/features/account/grants.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { requireScope, type Actor } from '#lib/server/authz.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError, OutOfScopeError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, PATIENT_SEARCH_LIMIT } from './constants.ts';
import * as repository from './repository.server.ts';
import type { PatientValues } from './repository.server.ts';
import type { PatientInput, PatientUpdateInput } from './schema.ts';

export type Patient = NonNullable<Awaited<ReturnType<typeof repository.findPatientById>>>;
export type PatientSummary = Awaited<ReturnType<typeof repository.searchPatients>>[number];
export type TransferCandidate = Awaited<
	ReturnType<typeof repository.listPatientsElsewhere>
>[number];

const EMPLOYEE_NUMBER_TAKEN = 'NIK ini sudah terdaftar di perusahaan ini.';

// Membawa pasien lama supaya petugas bisa memilihnya, bukan membuat data ganda.
// `others` adalah orang yang sama di perusahaan lain, yang bisa dipindahkan (D-70).
export class DuplicatePatientError extends ConflictError {
	readonly patients: PatientSummary[];
	readonly canConfirm: boolean;
	readonly others: TransferCandidate[];

	constructor(
		userMessage: string,
		patients: PatientSummary[],
		options: ErrorOptions & { canConfirm: boolean; others?: TransferCandidate[] }
	) {
		super(userMessage, options);
		this.patients = patients;
		this.canConfirm = options.canConfirm;
		this.others = options.others ?? [];
	}
}

const collapseSpaces = (value: string) => value.replace(/\s+/g, ' ');

function toValues(input: PatientUpdateInput): PatientValues {
	return {
		employeeNumber: input.employeeNumber || null,
		name: collapseSpaces(input.name),
		birthDate: input.birthDate,
		sex: input.sex,
		department: input.department || null,
		jobTitle: input.jobTitle || null,
		workLocation: input.workLocation || null,
		email: input.email || null,
		phone: input.phone || null,
		address: input.address || null
	};
}

async function requireFreeEmployeeNumber(
	tx: Tx,
	companyId: string,
	employeeNumber: string | null,
	exceptPatientId?: number
) {
	if (!employeeNumber) return;
	const existing = await repository.findPatientByEmployeeNumber(tx, companyId, employeeNumber);
	if (!existing || existing.id === exceptPatientId) return;
	throw new DuplicatePatientError(EMPLOYEE_NUMBER_TAKEN, [existing], { canConfirm: false });
}

// Di luar scope dijawab 404 supaya keberadaan pasien tidak terungkap (ERR-17).
export async function requirePatient(
	dbOrTx: DbOrTx,
	actor: Actor,
	patientId: number
): Promise<Patient> {
	const patient = await repository.findPatientById(dbOrTx, patientId);
	if (!patient) throw new NotFoundError();
	if (!actor.grants.some((grant) => grantCoversCompany(grant, patient.companyId))) {
		throw new OutOfScopeError(actor, {
			entityType: AUDIT_ENTITY.PATIENT,
			entityId: patientId,
			companyId: patient.companyId
		});
	}
	return patient;
}

// Baris pasien dikunci supaya dua kunjungan untuk orang yang sama tidak dibuat bersamaan.
export async function lockPatient(tx: Tx, actor: Actor, patientId: number): Promise<Patient> {
	await repository.lockPatient(tx, patientId);
	return requirePatient(tx, actor, patientId);
}

export async function searchPatients(actor: Actor, search: string): Promise<PatientSummary[]> {
	const filter = companyFilterOf(actor.grants);
	if (!search || (!filter.all && filter.companyIds.length === 0)) return [];
	return repository.searchPatients(db, {
		companyIds: filter.all ? null : filter.companyIds,
		search,
		limit: PATIENT_SEARCH_LIMIT
	});
}

export async function getPatient(
	actor: Actor,
	patientId: number,
	context: RequestContext
): Promise<Patient> {
	const patient = await requirePatient(db, actor, patientId);
	await recordViewOnce({
		...auditActor(actor, context),
		action: AUDIT_ACTION.PATIENT_VIEWED,
		entityType: AUDIT_ENTITY.PATIENT,
		entityId: String(patientId),
		companyId: patient.companyId,
		patientId: String(patientId)
	});
	return patient;
}

// Dipanggil saat kunjungan dimulai, di transaksi yang sama.
export async function registerPatient(
	tx: Tx,
	actor: Actor,
	input: PatientInput,
	context: RequestContext
): Promise<Patient> {
	requireScope(actor, input.companyId);
	const values = toValues(input);
	await requireFreeEmployeeNumber(tx, input.companyId, values.employeeNumber);
	const sameIdentity = await repository.listPatientsByIdentity(tx, input.companyId, values);
	if (sameIdentity.length > 0 && !input.confirmDuplicate) {
		throw new DuplicatePatientError(
			'Sudah ada pasien dengan nama dan tanggal lahir yang sama. Pilih pasien itu, atau centang konfirmasi jika memang orang yang berbeda.',
			sameIdentity,
			{ canConfirm: true }
		);
	}
	const elsewhere = input.confirmDuplicate
		? []
		: await repository.listPatientsElsewhere(tx, input.companyId, values);
	if (elsewhere.length > 0) {
		throw new DuplicatePatientError(
			'Ada pasien dengan nama dan tanggal lahir yang sama di perusahaan lain. Tanyakan ke pasien apakah ia pindah dari perusahaan itu. Jika ya, pilih Pindahkan. Jika bukan, centang konfirmasi.',
			[],
			{ canConfirm: true, others: elsewhere }
		);
	}

	let patientId: number;
	try {
		patientId = await repository.insertPatient(tx, {
			...values,
			companyId: input.companyId,
			createdBy: actor.userId
		});
	} catch (cause) {
		if (!isDuplicateKeyError(cause)) throw cause;
		throw new DuplicatePatientError(EMPLOYEE_NUMBER_TAKEN, [], { cause, canConfirm: false });
	}
	await recordAudit(tx, {
		...auditActor(actor, context),
		action: AUDIT_ACTION.PATIENT_CREATED,
		entityType: AUDIT_ENTITY.PATIENT,
		entityId: String(patientId),
		companyId: input.companyId,
		patientId: String(patientId),
		after: values
	});
	return requirePatient(tx, actor, patientId);
}

function biodataOf(patient: Patient): PatientValues {
	return {
		employeeNumber: patient.employeeNumber,
		name: patient.name,
		birthDate: patient.birthDate,
		sex: patient.sex,
		department: patient.department,
		jobTitle: patient.jobTitle,
		workLocation: patient.workLocation,
		email: patient.email,
		phone: patient.phone,
		address: patient.address
	};
}

export async function updatePatient(
	actor: Actor,
	patientId: number,
	input: PatientUpdateInput,
	context: RequestContext
): Promise<void> {
	const values = toValues(input);
	try {
		await db.transaction(async (tx) => {
			const patient = await lockPatient(tx, actor, patientId);
			await requireFreeEmployeeNumber(tx, patient.companyId, values.employeeNumber, patientId);
			await repository.updatePatient(tx, patientId, values, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PATIENT_UPDATED,
				entityType: AUDIT_ENTITY.PATIENT,
				entityId: String(patientId),
				companyId: patient.companyId,
				patientId: String(patientId),
				before: biodataOf(patient),
				after: values
			});
		});
	} catch (cause) {
		if (!isDuplicateKeyError(cause)) throw cause;
		throw new DuplicatePatientError(EMPLOYEE_NUMBER_TAKEN, [], { cause, canConfirm: false });
	}
}

// Pasien pindah ke perusahaan di form; riwayat kunjungannya tetap satu (D-70). Identitas harus sama
// persis dengan data lama, supaya pasien perusahaan lain tidak bisa dipindahkan lewat id saja.
// Kunjungan yang masih berjalan dan jadwal kontrol di klinik lama dicek pemanggil.
export async function transferPatient(
	tx: Tx,
	actor: Actor,
	patientId: number,
	input: PatientInput,
	context: RequestContext
): Promise<Patient> {
	requireScope(actor, input.companyId);
	const values = toValues(input);
	await repository.lockPatient(tx, patientId);
	const patient = await repository.findPatientById(tx, patientId);
	if (!patient || patient.name !== values.name || patient.birthDate !== values.birthDate) {
		throw new NotFoundError();
	}
	if (patient.companyId === input.companyId) {
		throw new ConflictError('Pasien ini sudah terdaftar di perusahaan ini.');
	}
	await requireFreeEmployeeNumber(tx, input.companyId, values.employeeNumber);

	const before = {
		companyId: patient.companyId,
		employeeNumber: patient.employeeNumber,
		department: patient.department,
		jobTitle: patient.jobTitle,
		workLocation: patient.workLocation
	};
	const after = {
		companyId: input.companyId,
		employeeNumber: values.employeeNumber,
		department: values.department,
		jobTitle: values.jobTitle,
		workLocation: values.workLocation
	};
	// Kontak yang dikosongkan di form pendaftaran tidak menghapus kontak yang sudah tersimpan.
	const contact = {
		email: values.email ?? patient.email,
		phone: values.phone ?? patient.phone,
		address: values.address ?? patient.address
	};
	try {
		await repository.updateEmployment(tx, patientId, { ...after, ...contact }, actor.userId);
	} catch (cause) {
		if (!isDuplicateKeyError(cause)) throw cause;
		throw new DuplicatePatientError(EMPLOYEE_NUMBER_TAKEN, [], { cause, canConfirm: false });
	}
	await repository.insertTransfer(tx, {
		patientId,
		fromCompanyId: before.companyId,
		fromEmployeeNumber: before.employeeNumber,
		fromDepartment: before.department,
		fromJobTitle: before.jobTitle,
		fromWorkLocation: before.workLocation,
		toCompanyId: after.companyId,
		toEmployeeNumber: after.employeeNumber,
		toDepartment: after.department,
		toJobTitle: after.jobTitle,
		toWorkLocation: after.workLocation,
		transferredBy: actor.userId
	});
	await recordAudit(tx, {
		...auditActor(actor, context),
		action: AUDIT_ACTION.PATIENT_TRANSFERRED,
		entityType: AUDIT_ENTITY.PATIENT,
		entityId: String(patientId),
		companyId: input.companyId,
		patientId: String(patientId),
		before,
		after
	});
	return requirePatient(tx, actor, patientId);
}

export async function listPatientTransfers(actor: Actor, patientId: number) {
	await requirePatient(db, actor, patientId);
	return repository.listTransfers(db, patientId);
}
