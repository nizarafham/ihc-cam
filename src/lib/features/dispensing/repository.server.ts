import { and, asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import {
	dispensingBatches,
	dispensings,
	inventoryItems,
	itemUnits,
	units,
	user
} from '#lib/server/db/schema/index.ts';

const givers = alias(user, 'givers');
const cancellers = alias(user, 'cancellers');

export async function listDispensings(db: DbOrTx, encounterId: number) {
	return db
		.select({
			id: dispensings.id,
			itemName: inventoryItems.name,
			itemCode: inventoryItems.code,
			qty: dispensings.qty,
			unitName: units.name,
			instructions: dispensings.instructions,
			givenAt: dispensings.givenAt,
			giverName: givers.name,
			cancelledAt: dispensings.cancelledAt,
			cancellerName: cancellers.name,
			cancelReason: dispensings.cancelReason
		})
		.from(dispensings)
		.innerJoin(inventoryItems, eq(inventoryItems.id, dispensings.itemId))
		.innerJoin(itemUnits, eq(itemUnits.id, dispensings.itemUnitId))
		.innerJoin(units, eq(units.id, itemUnits.unitId))
		.innerJoin(givers, eq(givers.id, dispensings.givenBy))
		.leftJoin(cancellers, eq(cancellers.id, dispensings.cancelledBy))
		.where(eq(dispensings.encounterId, encounterId))
		.orderBy(asc(dispensings.id));
}

export async function insertDispensing(
	db: DbOrTx,
	values: {
		encounterId: number;
		itemId: number;
		itemUnitId: number;
		unitFactor: number;
		qty: number;
		instructions: string | null;
		givenBy: string;
	}
): Promise<number> {
	const [row] = await db.insert(dispensings).values(values).$returningId();
	if (!row) throw new Error('Insert dispensings tidak mengembalikan id');
	return row.id;
}

export async function insertBatches(
	db: DbOrTx,
	rows: {
		dispensingId: number;
		batchId: number;
		qtyBase: number;
		purchaseUnitPrice: string | null;
		purchaseUnitFactor: number | null;
	}[]
) {
	await db.insert(dispensingBatches).values(rows);
}

export async function findDispensing(db: DbOrTx, encounterId: number, dispensingId: number) {
	const [row] = await db
		.select({
			id: dispensings.id,
			itemId: dispensings.itemId,
			cancelledAt: dispensings.cancelledAt
		})
		.from(dispensings)
		.where(and(eq(dispensings.id, dispensingId), eq(dispensings.encounterId, encounterId)));
	return row;
}

export async function listBatches(db: DbOrTx, dispensingId: number) {
	return db
		.select({ batchId: dispensingBatches.batchId, qtyBase: dispensingBatches.qtyBase })
		.from(dispensingBatches)
		.where(eq(dispensingBatches.dispensingId, dispensingId));
}

export async function cancelDispensing(
	db: DbOrTx,
	dispensingId: number,
	values: { cancelledBy: string; cancelledAt: Date; cancelReason: string }
) {
	await db.update(dispensings).set(values).where(eq(dispensings.id, dispensingId));
}
