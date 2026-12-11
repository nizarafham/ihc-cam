// Jumlah dalam satuan input diubah ke satuan dasar item (D-47, FR-INV-031).
// Contoh AC-INV-06: 2 box dengan faktor 100 tablet = 200 tablet.
export function toBaseQty(qty: number, factor: number): number {
	if (!Number.isInteger(qty) || !Number.isInteger(factor) || factor < 1) {
		throw new Error(`Konversi tidak valid: ${qty} x ${factor}`);
	}
	return qty * factor;
}
