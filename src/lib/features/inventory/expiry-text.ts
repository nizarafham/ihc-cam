// Sisa waktu stok sebelum kedaluwarsa; batch masih boleh dipakai di hari kedaluwarsanya (D-48).
export function expiryText(daysLeft: number): string {
	if (daysLeft < 0) return 'Kedaluwarsa';
	return daysLeft === 0 ? 'Hari terakhir' : `${daysLeft} hari lagi`;
}
