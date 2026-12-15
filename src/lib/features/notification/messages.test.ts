import { describe, expect, it } from 'vitest';
import { requestReceived, requestSubmitted, returnReceived } from './messages.ts';

const document = { number: 'PS-CMP/1-20261215-0001', clinicName: 'IHC Contoh' };

describe('teks notifikasi (D-83)', () => {
	it('menaut ke dokumennya walau nomornya berisi garis miring', () => {
		expect(requestSubmitted(document).href).toBe('/stok/permintaan/PS-CMP%2F1-20261215-0001');
	});

	it('menyebut selisih hanya jika jumlah yang diterima kurang', () => {
		expect(requestReceived(document, 0).body).toBe('IHC Contoh · PS-CMP/1-20261215-0001');
		expect(requestReceived(document, 2).body).toContain('ada selisih jumlah');
		expect(returnReceived('RT-1', 0).body).toBe('RT-1');
		expect(returnReceived('RT-1', 1).body).toBe('RT-1 · ada selisih jumlah');
	});
});
