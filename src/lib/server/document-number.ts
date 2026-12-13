import { and, eq, sql } from 'drizzle-orm';
import { todayInJakarta } from '#lib/dates.ts';
import type { Tx } from './db/create-db.ts';
import { documentCounters } from './db/schema/index.ts';

// Satu tempat untuk semua awalan, supaya dua jenis dokumen tidak berbagi urutan.
export const DOCUMENT_PREFIX = {
	ENCOUNTER: 'KJ',
	SICK_LEAVE: 'SS',
	REFERRAL: 'SR',
	STOCK_REQUEST: 'PS',
	STOCK_RETURN: 'RT',
	PURCHASE_RECEIPT: 'PN'
} as const;
export type DocumentPrefix = (typeof DOCUMENT_PREFIX)[keyof typeof DOCUMENT_PREFIX];

// Hasil service yang membuat dokumen: id untuk proses berikutnya, nomor untuk URL dan tampilan.
export type CreatedDocument = { id: number; number: string };

const SEQUENCE_DIGITS = 4;

export function formatDocumentNumber(
	prefix: DocumentPrefix,
	code: string,
	day: string,
	sequence: number
): string {
	const sequenceText = String(sequence).padStart(SEQUENCE_DIGITS, '0');
	return `${prefix}-${code}-${day.replaceAll('-', '')}-${sequenceText}`;
}

// Urutan per jenis, perusahaan, dan tanggal Jakarta (D-79). Baris penghitung terkunci sampai
// transaksi selesai, jadi dua dokumen yang dibuat bersamaan tidak mendapat nomor yang sama, dan
// nomor dari transaksi yang batal ikut batal.
export async function nextDocumentNumber(
	tx: Tx,
	prefix: DocumentPrefix,
	code: string,
	at: Date
): Promise<string> {
	const day = todayInJakarta(at);
	await tx
		.insert(documentCounters)
		.values({ prefix, code, day, lastSequence: 1 })
		.onDuplicateKeyUpdate({ set: { lastSequence: sql`${documentCounters.lastSequence} + 1` } });
	const [row] = await tx
		.select({ lastSequence: documentCounters.lastSequence })
		.from(documentCounters)
		.where(
			and(
				eq(documentCounters.prefix, prefix),
				eq(documentCounters.code, code),
				eq(documentCounters.day, day)
			)
		)
		.for('update');
	if (!row) throw new Error('Penghitung nomor dokumen tidak ditemukan');
	return formatDocumentNumber(prefix, code, day, row.lastSequence);
}
