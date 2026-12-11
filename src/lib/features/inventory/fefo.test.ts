import { describe, expect, it } from 'vitest';
import { allocateFefo, isExpired } from './fefo.ts';

const today = '2026-12-09';

describe('allocateFefo (D-48)', () => {
	it('mengambil batch dengan kedaluwarsa paling dekat lebih dulu', () => {
		const result = allocateFefo(
			[
				{ batchId: 1, expiresOn: '2027-06-30', qty: 50 },
				{ batchId: 2, expiresOn: '2027-01-31', qty: 30 }
			],
			40,
			today
		);

		expect(result).toEqual({
			allocations: [
				{ batchId: 2, qty: 30 },
				{ batchId: 1, qty: 10 }
			],
			shortfall: 0
		});
	});

	it('melewati batch kedaluwarsa dan batch kosong, tetapi memakai batch yang kedaluwarsa hari ini', () => {
		const result = allocateFefo(
			[
				{ batchId: 1, expiresOn: '2026-12-08', qty: 100 },
				{ batchId: 2, expiresOn: '2026-12-10', qty: 0 },
				{ batchId: 3, expiresOn: today, qty: 20 }
			],
			10,
			today
		);

		expect(result.allocations).toEqual([{ batchId: 3, qty: 10 }]);
	});

	it('mengembalikan kekurangan jika stok tidak cukup', () => {
		const result = allocateFefo([{ batchId: 1, expiresOn: '2027-01-01', qty: 5 }], 8, today);

		expect(result).toEqual({ allocations: [{ batchId: 1, qty: 5 }], shortfall: 3 });
	});

	it('memakai stok tanpa kedaluwarsa paling akhir', () => {
		const result = allocateFefo(
			[
				{ batchId: 1, expiresOn: null, qty: 10 },
				{ batchId: 2, expiresOn: '2027-01-01', qty: 5 }
			],
			7,
			today
		);

		expect(result.allocations).toEqual([
			{ batchId: 2, qty: 5 },
			{ batchId: 1, qty: 2 }
		]);
	});
});

describe('isExpired', () => {
	it('menganggap batch kedaluwarsa mulai sehari setelah tanggalnya', () => {
		expect(isExpired('2026-12-08', today)).toBe(true);
		expect(isExpired(today, today)).toBe(false);
		expect(isExpired(null, today)).toBe(false);
	});
});
