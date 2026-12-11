import type { ButtonTone } from './button-style.ts';

export type ConfirmRequest = {
	title: string;
	description?: string;
	// Teks tombol yang menyetujui.
	label: string;
	tone?: ButtonTone;
};

// Satu dialog konfirmasi untuk seluruh aplikasi, dipasang sekali di layout (app).
export const confirmation = $state<{ isOpen: boolean; request: ConfirmRequest | null }>({
	isOpen: false,
	request: null
});

let resolveAnswer: ((isConfirmed: boolean) => void) | undefined;

export function askConfirm(request: ConfirmRequest): Promise<boolean> {
	confirmation.request = { ...request };
	confirmation.isOpen = true;
	return new Promise((resolve) => {
		resolveAnswer = resolve;
	});
}

export function answerConfirm(isConfirmed: boolean) {
	confirmation.isOpen = false;
	resolveAnswer?.(isConfirmed);
	resolveAnswer = undefined;
}
