import { and, asc, count, eq, inArray, like, max, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type { ListWindow } from '#lib/list-query.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { containsPattern } from '#lib/server/db/like.ts';
import {
	companyProcedurePrices,
	encounterProcedures,
	procedures,
	user
} from '#lib/server/db/schema/index.ts';
import { sortOrder, type SortOptions } from '#lib/server/db/sort-order.ts';

// ---- Master tindakan

export type ProcedureValues = { code: string; name: string };

const procedureColumns = {
	id: procedures.id,
	code: procedures.code,
	name: procedures.name,
	isActive: procedures.isActive
};

const PROCEDURE_ORDER: SortOptions = { no: [[procedures.name, asc]] };

function searchWhere(search: string) {
	if (!search) return undefined;
	const pattern = containsPattern(search);
	return or(like(procedures.code, pattern), like(procedures.name, pattern));
}

export async function listProcedurePage(
	db: DbOrTx,
	{ search, sort, limit, offset }: ListWindow & { search: string }
) {
	return db
		.select(procedureColumns)
		.from(procedures)
		.where(searchWhere(search))
		.orderBy(...sortOrder(PROCEDURE_ORDER, sort))
		.limit(limit)
		.offset(offset);
}

export async function countProcedures(db: DbOrTx, search: string) {
	const [row] = await db.select({ total: count() }).from(procedures).where(searchWhere(search));
	return row?.total ?? 0;
}

export async function listActiveProcedures(db: DbOrTx) {
	return db
		.select({ id: procedures.id, code: procedures.code, name: procedures.name })
		.from(procedures)
		.where(eq(procedures.isActive, true))
		.orderBy(asc(procedures.name));
}

export async function findProcedureById(db: DbOrTx, procedureId: number) {
	const [row] = await db
		.select(procedureColumns)
		.from(procedures)
		.where(eq(procedures.id, procedureId));
	return row;
}

export async function listProceduresByCodes(db: DbOrTx, codes: string[]) {
	if (codes.length === 0) return [];
	return db
		.select({ id: procedures.id, code: procedures.code })
		.from(procedures)
		.where(inArray(procedures.code, codes));
}

export async function insertProcedure(
	db: DbOrTx,
	values: ProcedureValues,
	createdBy: string | null
): Promise<number> {
	const [row] = await db
		.insert(procedures)
		.values({ ...values, createdBy })
		.$returningId();
	if (!row) throw new Error('Insert procedures tidak mengembalikan id');
	return row.id;
}

export async function setProcedureCode(db: DbOrTx, procedureId: number, code: string) {
	await db.update(procedures).set({ code }).where(eq(procedures.id, procedureId));
}

export async function updateProcedureName(
	db: DbOrTx,
	procedureId: number,
	name: string,
	updatedBy: string
) {
	await db
		.update(procedures)
		.set({ name, updatedBy, updatedAt: new Date() })
		.where(eq(procedures.id, procedureId));
}

export async function setProcedureActive(
	db: DbOrTx,
	procedureId: number,
	isActive: boolean,
	updatedBy: string
) {
	await db
		.update(procedures)
		.set({ isActive, updatedBy, updatedAt: new Date() })
		.where(eq(procedures.id, procedureId));
}

// ---- Harga per perusahaan

// Harga berlaku = baris terakhir per perusahaan dan tindakan.
export async function listCurrentPrices(
	db: DbOrTx,
	filter: { procedureIds: number[]; companyIds: string[] }
) {
	if (filter.procedureIds.length === 0 || filter.companyIds.length === 0) return [];
	const latest = db
		.select({ id: max(companyProcedurePrices.id) })
		.from(companyProcedurePrices)
		.where(
			and(
				inArray(companyProcedurePrices.procedureId, filter.procedureIds),
				inArray(companyProcedurePrices.companyId, filter.companyIds)
			)
		)
		.groupBy(companyProcedurePrices.companyId, companyProcedurePrices.procedureId);
	return db
		.select({
			companyId: companyProcedurePrices.companyId,
			procedureId: companyProcedurePrices.procedureId,
			unitPrice: companyProcedurePrices.unitPrice,
			createdAt: companyProcedurePrices.createdAt,
			createdByName: user.name
		})
		.from(companyProcedurePrices)
		.innerJoin(user, eq(user.id, companyProcedurePrices.createdBy))
		.where(inArray(companyProcedurePrices.id, latest));
}

export async function insertPrices(
	db: DbOrTx,
	rows: { companyId: string; procedureId: number; unitPrice: string; createdBy: string }[]
) {
	if (rows.length === 0) return;
	await db.insert(companyProcedurePrices).values(rows);
}

// ---- Tindakan di kunjungan

const performers = alias(user, 'performers');
const cancellers = alias(user, 'cancellers');

export async function listEncounterProcedures(db: DbOrTx, encounterId: number) {
	return db
		.select({
			id: encounterProcedures.id,
			procedureName: procedures.name,
			procedureCode: procedures.code,
			qty: encounterProcedures.qty,
			note: encounterProcedures.note,
			performedAt: encounterProcedures.performedAt,
			performerName: performers.name,
			cancelledAt: encounterProcedures.cancelledAt,
			cancellerName: cancellers.name,
			cancelReason: encounterProcedures.cancelReason
		})
		.from(encounterProcedures)
		.innerJoin(procedures, eq(procedures.id, encounterProcedures.procedureId))
		.innerJoin(performers, eq(performers.id, encounterProcedures.performedBy))
		.leftJoin(cancellers, eq(cancellers.id, encounterProcedures.cancelledBy))
		.where(eq(encounterProcedures.encounterId, encounterId))
		.orderBy(asc(encounterProcedures.id));
}

export async function insertEncounterProcedure(
	db: DbOrTx,
	values: {
		encounterId: number;
		procedureId: number;
		qty: number;
		unitPrice: string | null;
		note: string | null;
		performedBy: string;
	}
): Promise<number> {
	const [row] = await db.insert(encounterProcedures).values(values).$returningId();
	if (!row) throw new Error('Insert encounter_procedures tidak mengembalikan id');
	return row.id;
}

export async function findEncounterProcedure(
	db: DbOrTx,
	encounterId: number,
	encounterProcedureId: number
) {
	const [row] = await db
		.select({ id: encounterProcedures.id, cancelledAt: encounterProcedures.cancelledAt })
		.from(encounterProcedures)
		.where(
			and(
				eq(encounterProcedures.id, encounterProcedureId),
				eq(encounterProcedures.encounterId, encounterId)
			)
		);
	return row;
}

export async function cancelEncounterProcedure(
	db: DbOrTx,
	encounterProcedureId: number,
	values: { cancelledBy: string; cancelledAt: Date; cancelReason: string }
) {
	await db
		.update(encounterProcedures)
		.set(values)
		.where(eq(encounterProcedures.id, encounterProcedureId));
}
