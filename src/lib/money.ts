// Uang dihitung dalam sen (integer), tidak pernah dengan float (TECH.md).

// Menerima angka dari form atau string decimal dari DB, mis. "12500.50" → 1250050.
export function toCents(amount: number | string): number {
	const cents = Math.round(Number(amount) * 100);
	if (!Number.isSafeInteger(cents) || cents < 0) {
		throw new Error(`Nominal tidak valid: ${amount}`);
	}
	return cents;
}

// Untuk kolom decimal(15,2): 1250050 → "12500.50".
export function centsToDecimal(cents: number): string {
	const whole = Math.trunc(cents / 100);
	const fraction = String(cents % 100).padStart(2, '0');
	return `${whole}.${fraction}`;
}
