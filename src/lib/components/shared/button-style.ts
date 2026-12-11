import type { ButtonVariant } from '#lib/components/ui/button/index.js';

// Pilihan gaya tombol untuk komponen bersama.
export type ButtonTone = 'primary' | 'info' | 'success' | 'warning' | 'danger';
export type ActionSize = 'default' | 'sm';

export const BUTTON_STYLE: Record<ButtonTone, { variant: ButtonVariant; class?: string }> = {
	primary: { variant: 'default' },
	info: { variant: 'secondary' },
	success: {
		variant: 'secondary',
		class:
			'bg-success-muted text-success hover:bg-success/20 aria-expanded:bg-success-muted aria-expanded:text-success'
	},
	warning: {
		variant: 'secondary',
		class:
			'bg-warning-muted text-warning hover:bg-warning/20 aria-expanded:bg-warning-muted aria-expanded:text-warning'
	},
	danger: { variant: 'destructive' }
};
