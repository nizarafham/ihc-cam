import { z } from 'zod';

// Tanggal kalender (YYYY-MM-DD) di Asia/Jakarta, dipakai untuk membandingkan tanggal kedaluwarsa.
const jakartaDate = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Asia/Jakarta',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

const DAY_MS = 24 * 60 * 60 * 1000;

export const isoDate = z.iso.date({ error: 'Tanggal tidak valid.' });

export function todayInJakarta(now: Date = new Date()): string {
	return jakartaDate.format(now);
}

// Jakarta tidak memakai daylight saving, jadi selisihnya selalu +07:00.
export function startOfDayInJakarta(date: string): Date {
	return new Date(`${date}T00:00:00+07:00`);
}

const utcMidnight = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function addDays(date: string, days: number): string {
	return new Date(utcMidnight(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, until: string): number {
	return (utcMidnight(until) - utcMidnight(from)) / DAY_MS;
}
