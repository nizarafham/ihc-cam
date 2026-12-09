// Drizzle membungkus error driver di `cause`, jadi rantai cause ditelusuri.
export function isDuplicateKeyError(cause: unknown): boolean {
	let current: unknown = cause;
	for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
		if ('code' in current && current.code === 'ER_DUP_ENTRY') return true;
		current = current.cause;
	}
	return false;
}
