import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { documentCounters } from './db/schema/index.ts';
import { testDb, withRollback } from './db/test/test-db.ts';
import { DOCUMENT_PREFIX, formatDocumentNumber, nextDocumentNumber } from './document-number.ts';

// 23.30 WIB tanggal 12 dan 00.30 WIB tanggal 13 Desember.
const LATE_EVENING = new Date('2026-12-12T16:30:00Z');
const AFTER_MIDNIGHT = new Date('2026-12-12T17:30:00Z');

const { ENCOUNTER, SICK_LEAVE } = DOCUMENT_PREFIX;

// Acak supaya tidak berbagi penghitung dengan test lain yang berjalan bersamaan.
const testCompanyId = () => `T-${crypto.randomUUID().slice(0, 8)}`;

describe('nomor dokumen (D-79)', () => {
	it('berurutan per jenis, ID perusahaan, dan tanggal Jakarta (D-80)', async () => {
		await withRollback(async (tx) => {
			const [code, other] = [testCompanyId(), testCompanyId()];

			expect(await nextDocumentNumber(tx, ENCOUNTER, code, LATE_EVENING)).toBe(
				`KJ-${code}-20261212-0001`
			);
			expect(await nextDocumentNumber(tx, ENCOUNTER, code, LATE_EVENING)).toBe(
				`KJ-${code}-20261212-0002`
			);
			expect(await nextDocumentNumber(tx, ENCOUNTER, code, AFTER_MIDNIGHT)).toBe(
				`KJ-${code}-20261213-0001`
			);
			expect(await nextDocumentNumber(tx, ENCOUNTER, other, LATE_EVENING)).toBe(
				`KJ-${other}-20261212-0001`
			);
			expect(await nextDocumentNumber(tx, SICK_LEAVE, code, LATE_EVENING)).toBe(
				`SS-${code}-20261212-0001`
			);
		});
	});

	it('urutan di atas 9999 tidak terpotong', () => {
		expect(formatDocumentNumber(ENCOUNTER, 'CMP-001', '2026-12-13', 12345)).toBe(
			'KJ-CMP-001-20261213-12345'
		);
	});

	// Transaksi nyata (bukan rollback), jadi penghitungnya dihapus di akhir.
	it('dua dokumen yang dibuat bersamaan mendapat nomor berbeda', async () => {
		const code = testCompanyId();
		try {
			const numbers = await Promise.all(
				[1, 2, 3].map(() =>
					testDb.transaction((tx) => nextDocumentNumber(tx, ENCOUNTER, code, LATE_EVENING))
				)
			);
			expect(numbers.sort()).toEqual([
				`KJ-${code}-20261212-0001`,
				`KJ-${code}-20261212-0002`,
				`KJ-${code}-20261212-0003`
			]);
		} finally {
			await testDb.delete(documentCounters).where(eq(documentCounters.code, code));
		}
	});
});
