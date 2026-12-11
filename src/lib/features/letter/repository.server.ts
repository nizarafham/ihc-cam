import { and, asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { encounterLetters, user } from '#lib/server/db/schema/index.ts';
import type { LetterType } from './constants.ts';
import type { LetterContent } from './schema.ts';

const issuers = alias(user, 'issuers');
const voiders = alias(user, 'voiders');

const letterColumns = {
	id: encounterLetters.id,
	type: encounterLetters.type,
	issuedAt: encounterLetters.issuedAt,
	issuerName: issuers.name,
	voidedAt: encounterLetters.voidedAt,
	voiderName: voiders.name,
	voidReason: encounterLetters.voidReason
};

export async function listLetters(db: DbOrTx, encounterId: number) {
	return db
		.select(letterColumns)
		.from(encounterLetters)
		.innerJoin(issuers, eq(issuers.id, encounterLetters.issuedBy))
		.leftJoin(voiders, eq(voiders.id, encounterLetters.voidedBy))
		.where(eq(encounterLetters.encounterId, encounterId))
		.orderBy(asc(encounterLetters.id));
}

export async function findLetter(db: DbOrTx, encounterId: number, letterId: number) {
	const [row] = await db
		.select({ ...letterColumns, content: encounterLetters.content })
		.from(encounterLetters)
		.innerJoin(issuers, eq(issuers.id, encounterLetters.issuedBy))
		.leftJoin(voiders, eq(voiders.id, encounterLetters.voidedBy))
		.where(and(eq(encounterLetters.id, letterId), eq(encounterLetters.encounterId, encounterId)));
	return row;
}

export async function insertLetter(
	db: DbOrTx,
	values: { encounterId: number; type: LetterType; content: LetterContent; issuedBy: string }
): Promise<number> {
	const [row] = await db.insert(encounterLetters).values(values).$returningId();
	if (!row) throw new Error('Insert encounter_letters tidak mengembalikan id');
	return row.id;
}

export async function voidLetter(
	db: DbOrTx,
	letterId: number,
	values: { voidedBy: string; voidedAt: Date; voidReason: string }
) {
	await db.update(encounterLetters).set(values).where(eq(encounterLetters.id, letterId));
}
