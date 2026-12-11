import { and, asc, eq, inArray, like, or } from 'drizzle-orm';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import { clinics, patients } from '#lib/server/db/schema/index.ts';

// Satu perusahaan punya satu klinik (D-44), jadi join ini tidak menggandakan baris.
const patientColumns = {
	id: patients.id,
	companyId: patients.companyId,
	companyName: clinics.companyName,
	clinicId: clinics.id,
	clinicName: clinics.name,
	clinicIsActive: clinics.isActive,
	employeeNumber: patients.employeeNumber,
	name: patients.name,
	birthDate: patients.birthDate,
	sex: patients.sex,
	department: patients.department,
	email: patients.email
};

export type PatientValues = {
	employeeNumber: string | null;
	name: string;
	birthDate: string;
	sex: string;
	department: string | null;
	email: string | null;
};

export async function searchPatients(
	db: DbOrTx,
	filter: { companyIds: string[] | null; search: string; limit: number }
) {
	const pattern = containsPattern(filter.search);
	return db
		.select(patientColumns)
		.from(patients)
		.innerJoin(clinics, eq(clinics.companyId, patients.companyId))
		.where(
			and(
				filter.companyIds ? inArray(patients.companyId, filter.companyIds) : undefined,
				or(like(patients.employeeNumber, pattern), like(patients.name, pattern))
			)
		)
		.orderBy(asc(patients.name), asc(patients.id))
		.limit(filter.limit);
}

export async function findPatientById(db: DbOrTx, patientId: number) {
	const [row] = await db
		.select(patientColumns)
		.from(patients)
		.innerJoin(clinics, eq(clinics.companyId, patients.companyId))
		.where(eq(patients.id, patientId));
	return row;
}

export async function findPatientByEmployeeNumber(
	db: DbOrTx,
	companyId: string,
	employeeNumber: string
) {
	const [row] = await db
		.select(patientColumns)
		.from(patients)
		.innerJoin(clinics, eq(clinics.companyId, patients.companyId))
		.where(and(eq(patients.companyId, companyId), eq(patients.employeeNumber, employeeNumber)));
	return row;
}

export async function listPatientsByIdentity(
	db: DbOrTx,
	companyId: string,
	identity: { name: string; birthDate: string }
) {
	return db
		.select(patientColumns)
		.from(patients)
		.innerJoin(clinics, eq(clinics.companyId, patients.companyId))
		.where(
			and(
				eq(patients.companyId, companyId),
				eq(patients.name, identity.name),
				eq(patients.birthDate, identity.birthDate)
			)
		)
		.orderBy(asc(patients.id));
}

export async function lockPatient(tx: Tx, patientId: number) {
	await tx
		.select({ id: patients.id })
		.from(patients)
		.where(eq(patients.id, patientId))
		.for('update');
}

export async function insertPatient(
	db: DbOrTx,
	values: PatientValues & { companyId: string; createdBy: string }
): Promise<number> {
	const [row] = await db.insert(patients).values(values).$returningId();
	if (!row) throw new Error('Insert patients tidak mengembalikan id');
	return row.id;
}

export async function updatePatient(db: DbOrTx, patientId: number, values: PatientValues) {
	await db.update(patients).set(values).where(eq(patients.id, patientId));
}
