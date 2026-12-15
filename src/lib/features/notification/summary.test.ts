import { describe, expect, it } from 'vitest';
import type { WaitingWork } from './constants.ts';
import { badgeText, bellTotal, waitingOnRoute } from './summary.ts';

const waiting: WaitingWork[] = [
	{ kind: 'SHIPMENT_TO_RECEIVE', total: 2 },
	{ kind: 'REQUEST_TO_REVIEW', total: 3 },
	{ kind: 'LOW_STOCK', total: 4 }
];

describe('angka lonceng dan menu (D-83)', () => {
	it('menjumlahkan pekerjaan yang ada di menu yang sama', () => {
		expect(waitingOnRoute(waiting, '/(app)/stok/permintaan')).toBe(5);
		expect(waitingOnRoute(waiting, '/(app)/stok')).toBe(4);
		expect(waitingOnRoute(waiting, '/(app)/obat')).toBe(0);
	});

	it('lonceng = semua angka menu ditambah yang belum dibaca', () => {
		expect(bellTotal({ unread: 1, waiting })).toBe(10);
	});

	it('dibatasi 99+', () => {
		expect(badgeText(99)).toBe('99');
		expect(badgeText(100)).toBe('99+');
	});
});
