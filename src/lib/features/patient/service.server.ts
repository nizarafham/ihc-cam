import { companyFilterOf, grantCoversCompany } from '#lib/features/account/grants.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import { db } from '#lib/server/db/index.ts';
import { ConflictError, NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, PATIENT_SEARCH_LIMIT } from './constants.ts';
import * as repository from './repository.server.ts';
import type { PatientValues } from './repository.server.ts';
import type { PatientInput, PatientUpdateInput } from './schema.ts';

export type Patient = NonNullable<Awaited<ReturnType<typeof repository.findPatientById>>>;

const EMPLOYEE_NUMBER_TAKEN = 'NIK ini sudah terdaftar di perusahaan ini.';

// Membawa pasien lama supaya petugas bisa memilihnya, bukan membuat data ganda.
export class DuplicatePatientError extends ConflictError {
	readonly patients: Patient[];
	readonly canConfirm: boolean;

	constructor(
		userMessage: string,
		patients: Patient[],
		options: ErrorOptions & { canConfirm: boolean }
	) {
		super(userMessage, options);
		this.patients = patients;
		this.canConfirm = options.canConfirm;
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
		email: input.email || null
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
	if (!patient || !actor.grants.some((grant) => grantCoversCompany(grant, patient.companyId))) {
		throw new NotFoundError();
	}
	return patient;
}

// Baris pasien dikunci supaya dua kunjungan untuk orang yang sama tidak dibuat bersamaan.
export async function lockPatient(tx: Tx, actor: Actor, patientId: number): Promise<Patient> {
	await repository.lockPatient(tx, patientId);
	return requirePatient(tx, actor, patientId);
}

export async function searchPatients(actor: Actor, search: string): Promise<Patient[]> {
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
	if (!actor.grants.some((grant) => grantCoversCompany(grant, input.companyId))) {
		throw new NotFoundError();
	}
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
			await repository.updatePatient(tx, patientId, values);
			const { employeeNumber, name, birthDate, sex, department, email } = patient;
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PATIENT_UPDATED,
				entityType: AUDIT_ENTITY.PATIENT,
				entityId: String(patientId),
				companyId: patient.companyId,
				patientId: String(patientId),
				before: { employeeNumber, name, birthDate, sex, department, email },
				after: values
			});
		});
	} catch (cause) {
		if (!isDuplicateKeyError(cause)) throw cause;
		throw new DuplicatePatientError(EMPLOYEE_NUMBER_TAKEN, [], { cause, canConfirm: false });
	}
}
