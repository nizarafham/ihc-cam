import { and, asc, desc, eq, inArray, like, ne, or } from 'drizzle-orm';
import type { DbOrTx, Tx } from '#lib/server/db/create-db.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import { alias } from 'drizzle-orm/mysql-core';
import { clinics, patients, patientTransfers, user } from '#lib/server/db/schema/index.ts';
import type { AllergyStatus } from './constants.ts';

// Untuk hasil pencarian: hanya identitas, tanpa kontak dan alergi.
// Satu perusahaan punya satu klinik (D-44), jadi join ini tidak menggandakan baris.
const summaryColumns = {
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
	department: patients.department
};

const patientColumns = {
	...summaryColumns,
	jobTitle: patients.jobTitle,
	workLocation: patients.workLocation,
	email: patients.email,
	phone: patients.phone,
	address: patients.address,
	allergyStatus: patients.allergyStatus,
	allergies: patients.allergies
};

export type PatientValues = {
	employeeNumber: string | null;
	name: string;
	birthDate: string;
	sex: string;
	department: string | null;
	jobTitle: string | null;
	workLocation: string | null;
	email: string | null;
	phone: string | null;
	address: string | null;
};

export async function searchPatients(
	db: DbOrTx,
	filter: { companyIds: string[] | null; search: string; limit: number }
) {
	const pattern = containsPattern(filter.search);
	return db
		.select(summaryColumns)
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
		.select(summaryColumns)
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
		.select(summaryColumns)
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

// Orang yang sama di perusahaan lain, untuk ditawarkan pindah (D-70). Hanya kolom untuk konfirmasi.
export async function listPatientsElsewhere(
	db: DbOrTx,
	companyId: string,
	identity: { name: string; birthDate: string }
) {
	return db
		.select({
			id: patients.id,
			name: patients.name,
			birthDate: patients.birthDate,
			sex: patients.sex,
			companyName: clinics.companyName
		})
		.from(patients)
		.innerJoin(clinics, eq(clinics.companyId, patients.companyId))
		.where(
			and(
				ne(patients.companyId, companyId),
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

export async function updatePatient(
	db: DbOrTx,
	patientId: number,
	values: PatientValues,
	updatedBy: string
) {
	await db
		.update(patients)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(patients.id, patientId));
}

export async function updateAllergy(
	db: DbOrTx,
	patientId: number,
	values: { allergyStatus: AllergyStatus; allergies: string | null },
	updatedBy: string
) {
	await db
		.update(patients)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(patients.id, patientId));
}

export type Employment = {
	companyId: string;
	employeeNumber: string | null;
	department: string | null;
	jobTitle: string | null;
	workLocation: string | null;
};

export async function updateEmployment(
	db: DbOrTx,
	patientId: number,
	values: Employment & { email: string | null; phone: string | null; address: string | null },
	updatedBy: string
) {
	await db
		.update(patients)
		.set({ ...values, updatedBy, updatedAt: new Date() })
		.where(eq(patients.id, patientId));
}

export async function insertTransfer(
	db: DbOrTx,
	values: {
		patientId: number;
		fromCompanyId: string;
		fromEmployeeNumber: string | null;
		fromDepartment: string | null;
		fromJobTitle: string | null;
		fromWorkLocation: string | null;
		toCompanyId: string;
		toEmployeeNumber: string | null;
		toDepartment: string | null;
		toJobTitle: string | null;
		toWorkLocation: string | null;
		transferredBy: string;
	}
) {
	await db.insert(patientTransfers).values(values);
}

const fromClinics = alias(clinics, 'from_clinics');
const toClinics = alias(clinics, 'to_clinics');

export async function listTransfers(db: DbOrTx, patientId: number) {
	return db
		.select({
			id: patientTransfers.id,
			fromCompanyName: fromClinics.companyName,
			toCompanyName: toClinics.companyName,
			transferredAt: patientTransfers.transferredAt,
			transferrerName: user.name
		})
		.from(patientTransfers)
		.innerJoin(fromClinics, eq(fromClinics.companyId, patientTransfers.fromCompanyId))
		.innerJoin(toClinics, eq(toClinics.companyId, patientTransfers.toCompanyId))
		.innerJoin(user, eq(user.id, patientTransfers.transferredBy))
		.where(eq(patientTransfers.patientId, patientId))
		.orderBy(desc(patientTransfers.transferredAt), desc(patientTransfers.id));
}
