import type { Tx } from '#lib/server/db/create-db.ts';
import { ValidationError } from '#lib/server/errors.ts';
import { NO_BATCH } from './constants.ts';
import * as repository from './repository.server.ts';
import type { BatchInput } from './repository.server.ts';

export type BatchRequest = {
	item: { id: number; requiresBatch: boolean };
	batchNumber: string;
	expiresOn: string | null;
};

const keyOf = (batch: { itemId: number; batchNumber: string }) =>
	`${batch.itemId}:${batch.batchNumber}`;

// Item tanpa batch selalu memakai batch NO_BATCH. Untuk item ber-batch, nomor batch dan kedaluwarsa
// boleh kosong (D-71); tanpa nomor batch, stok dikelompokkan per tanggal kedaluwarsa.
function normalize(request: BatchRequest): BatchInput {
	if (!request.item.requiresBatch) {
		return { itemId: request.item.id, batchNumber: NO_BATCH, expiresOn: null };
	}
	const batchNumber = request.batchNumber.trim() || request.expiresOn || NO_BATCH;
	return { itemId: request.item.id, batchNumber, expiresOn: request.expiresOn };
}

export async function resolveBatch(tx: Tx, request: BatchRequest): Promise<number> {
	const [resolved] = await resolveBatches(tx, [request]);
	if (!resolved) throw new Error('resolveBatches tidak mengembalikan batch');
	return resolved.batchId;
}

// Setiap permintaan dikembalikan beserta batch_id-nya.
// Batch baru dibuat; batch lama dipakai jika tanggal kedaluwarsanya sama.
export async function resolveBatches<T extends BatchRequest>(
	tx: Tx,
	requests: T[]
): Promise<(T & { batchId: number })[]> {
	const inputs = requests.map(normalize);
	const unique = [...new Map(inputs.map((input) => [keyOf(input), input])).values()];
	await repository.insertMissingBatches(tx, unique);
	const rows = new Map(
		(await repository.selectBatches(tx, unique)).map((row) => [keyOf(row), row])
	);

	return requests.map((request, index) => {
		const input = inputs[index];
		const row = input && rows.get(keyOf(input));
		if (!input || !row) throw new Error('Batch tidak ditemukan setelah disimpan');
		if (row.expiresOn !== input.expiresOn) {
			throw new ValidationError(
				`Batch ${input.batchNumber} sudah tercatat dengan tanggal kedaluwarsa ${row.expiresOn ?? '-'}.`
			);
		}
		return { ...request, batchId: row.id };
	});
}
