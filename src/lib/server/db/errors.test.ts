import { describe, expect, it } from 'vitest';
import { isDuplicateKeyError } from './errors.ts';

const KEY = 'procedures_name_unique';

// Drizzle membungkus error driver di `cause`.
function wrapped(message: string, code = 'ER_DUP_ENTRY') {
	return new Error('Failed query', { cause: Object.assign(new Error(message), { code }) });
}

describe('isDuplicateKeyError', () => {
	it.each([
		['MySQL', `Duplicate entry 'Jahit luka' for key 'procedures.${KEY}'`],
		['MariaDB', `Duplicate entry 'Jahit luka' for key '${KEY}'`]
	])('mengenali index unik dari pesan %s', (_server, message) => {
		expect(isDuplicateKeyError(wrapped(message), KEY)).toBe(true);
		expect(isDuplicateKeyError(wrapped(message), 'procedures_code_unique')).toBe(false);
	});

	it('tidak tertipu nama index di dalam nilai yang diketik', () => {
		const message = `Duplicate entry '${KEY}' for key 'procedures.procedures_code_unique'`;
		expect(isDuplicateKeyError(wrapped(message), KEY)).toBe(false);
	});

	it('error lain bukan nilai dobel', () => {
		expect(isDuplicateKeyError(wrapped('Deadlock found', 'ER_LOCK_DEADLOCK'))).toBe(false);
	});
});
