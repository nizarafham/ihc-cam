import { error } from '@sveltejs/kit';

// Id di URL yang bukan bilangan bulat positif diperlakukan seperti data yang tidak ada.
export function idParam(value: string): number {
	const id = Number(value);
	if (!Number.isSafeInteger(id) || id <= 0) error(404, 'Data tidak ditemukan.');
	return id;
}
