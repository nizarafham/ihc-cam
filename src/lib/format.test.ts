import { expect, it } from 'vitest';
import { formatDuration, formatTimeRange } from './format.ts';

it.each([
	[0, '0 mnt'],
	[59_999, '0 mnt'],
	[45 * 60_000, '45 mnt'],
	[75 * 60_000, '1 jam 15 mnt'],
	[26 * 3_600_000, '26 jam 0 mnt']
])('lama %i ms tampil sebagai %s', (ms, text) => {
	expect(formatDuration(ms)).toBe(text);
});

it.each([
	['2026-12-14T01:15:00Z', '2026-12-14T02:40:00Z', '14 Des 2026, 08.15 – 09.40'],
	// 23.30 sampai 01.10 WIB keesokan harinya.
	['2026-12-14T16:30:00Z', '2026-12-14T18:10:00Z', '14 Des 2026, 23.30 – 15 Des 2026, 01.10'],
	['2026-12-14T01:15:00Z', null, '14 Des 2026, 08.15']
])('kunjungan %s sampai %s tampil sebagai %s', (start, end, text) => {
	expect(formatTimeRange(new Date(start), end ? new Date(end) : null)).toBe(text);
});
