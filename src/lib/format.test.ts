import { expect, it } from 'vitest';
import { formatDuration } from './format.ts';

it.each([
	[0, '0 mnt'],
	[59_999, '0 mnt'],
	[45 * 60_000, '45 mnt'],
	[75 * 60_000, '1 jam 15 mnt'],
	[26 * 3_600_000, '26 jam 0 mnt']
])('lama %i ms tampil sebagai %s', (ms, text) => {
	expect(formatDuration(ms)).toBe(text);
});
