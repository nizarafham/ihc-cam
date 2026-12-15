// Drizzle membungkus error driver di `cause`, jadi rantai cause ditelusuri.
// `key` mempersempit ke satu index unik. Pesan MySQL menyebut namanya, misalnya
// "Duplicate entry 'x' for key 'procedures.procedures_name_unique'".
// MariaDB (dipakai Hostinger) menulisnya tanpa nama tabel: "for key 'procedures_name_unique'".
export function isDuplicateKeyError(cause: unknown, key?: string): boolean {
	let current: unknown = cause;
	for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
		if ('code' in current && current.code === 'ER_DUP_ENTRY') {
			const { message } = current;
			return key === undefined || message.endsWith(`.${key}'`) || message.endsWith(`key '${key}'`);
		}
		current = current.cause;
	}
	return false;
}
