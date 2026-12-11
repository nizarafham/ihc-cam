// Warna muda untuk badge dan tombol, supaya artinya sama di semua halaman.
export type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export const TONE_CLASS: Record<Tone, string> = {
	info: 'bg-secondary text-secondary-foreground',
	success: 'bg-success-muted text-success',
	warning: 'bg-warning-muted text-warning',
	danger: 'bg-destructive/10 text-destructive',
	neutral: 'bg-muted text-foreground'
};
