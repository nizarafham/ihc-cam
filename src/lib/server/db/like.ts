// Pola LIKE "mengandung", dengan karakter khusus LIKE di-escape supaya input user dibaca apa adanya.
export function containsPattern(value: string): string {
	return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
