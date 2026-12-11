import { DATABASE_URL } from '$app/env/private';
import { createDb } from './create-db.ts';

export const { db } = createDb(DATABASE_URL);
export type { Db, Tx, DbOrTx } from './create-db.ts';
