import { todayInJakarta } from './dates.ts';

const LOCALE = 'id-ID';
const TIME_ZONE = 'Asia/Jakarta';

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
	timeZone: TIME_ZONE,
	dateStyle: 'medium',
	timeStyle: 'short'
});

const timeFormat = new Intl.DateTimeFormat(LOCALE, {
	timeZone: TIME_ZONE,
	timeStyle: 'short'
});

// Tanggal kalender (kedaluwarsa, faktur) tidak punya zona; dibaca dan ditulis sebagai UTC supaya tidak bergeser.
const calendarDateFormat = new Intl.DateTimeFormat(LOCALE, {
	timeZone: 'UTC',
	dateStyle: 'medium'
});

const numberFormat = new Intl.NumberFormat(LOCALE);

const rupiahFormat = new Intl.NumberFormat(LOCALE, {
	style: 'currency',
	currency: 'IDR',
	minimumFractionDigits: 0,
	maximumFractionDigits: 2
});

// Waktu disimpan UTC; konversi ke Asia/Jakarta hanya saat ditampilkan.
export function formatDateTime(value: Date): string {
	return dateTimeFormat.format(value);
}

// Jam mulai sampai jam selesai. Tanggal selesai hanya ditulis jika beda hari di Jakarta.
export function formatTimeRange(start: Date, end: Date | null): string {
	if (!end) return formatDateTime(start);
	const sameDay = todayInJakarta(start) === todayInJakarta(end);
	return `${formatDateTime(start)} – ${sameDay ? timeFormat.format(end) : formatDateTime(end)}`;
}

// Lama dalam jam dan menit, dibulatkan ke bawah: 75 menit → "1 jam 15 mnt".
export function formatDuration(ms: number): string {
	const minutes = Math.max(0, Math.floor(ms / 60_000));
	const hours = Math.floor(minutes / 60);
	return hours > 0 ? `${hours} jam ${minutes % 60} mnt` : `${minutes} mnt`;
}

// value berformat YYYY-MM-DD.
export function formatCalendarDate(value: string): string {
	return calendarDateFormat.format(new Date(`${value}T00:00:00Z`));
}

export function formatNumber(value: number): string {
	return numberFormat.format(value);
}

// Nilai dalam sen (lib/money.ts); pembagian di sini hanya untuk tampilan.
export function formatRupiah(cents: number): string {
	return rupiahFormat.format(cents / 100);
}
