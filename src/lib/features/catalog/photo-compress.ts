// Hanya berjalan di browser: memakai canvas untuk mengecilkan foto sebelum diunggah (D-78).
import { MAX_PHOTO_BYTES, PHOTO_CONTENT_TYPE } from './constants.ts';

// Sisi terpanjang awal; cukup jelas untuk mengenali kemasan obat.
const MAX_SIDE = 1200;
const SHRINK_STEPS = 7;
const QUALITIES = [0.85, 0.7, 0.55];

type Attempt = { side: number; quality: number };

// Kualitas diturunkan dulu, baru ukurannya, supaya foto tetap sebesar mungkin.
const ATTEMPTS: Attempt[] = Array.from({ length: SHRINK_STEPS }, (_, step) =>
	Math.round(MAX_SIDE * 0.75 ** step)
).flatMap((side) => QUALITIES.map((quality) => ({ side, quality })));

function encode(bitmap: ImageBitmap, { side, quality }: Attempt): Promise<Blob> {
	const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const context = canvas.getContext('2d');
	if (!context) return Promise.reject(new Error('Canvas tidak tersedia'));
	// JPEG tidak punya latar transparan; tanpa ini bagian transparan PNG menjadi hitam.
	context.fillStyle = 'white';
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new Error('Foto gagal dikompres'))),
			PHOTO_CONTENT_TYPE.JPEG,
			quality
		);
	});
}

async function firstFitting(bitmap: ImageBitmap, attempts: Attempt[]): Promise<Blob> {
	const [attempt, ...rest] = attempts;
	if (!attempt) throw new Error('Foto tidak bisa dikecilkan sampai batasnya');
	const blob = await encode(bitmap, attempt);
	return blob.size <= MAX_PHOTO_BYTES ? blob : firstFitting(bitmap, rest);
}

// Foto kecil pun selalu digambar ulang, supaya data tambahan dari kamera (misalnya lokasi GPS) ikut terbuang.
export async function compressPhoto(file: File): Promise<File> {
	const bitmap = await createImageBitmap(file);
	try {
		const blob = await firstFitting(bitmap, ATTEMPTS);
		return new File([blob], 'foto.jpg', { type: PHOTO_CONTENT_TYPE.JPEG });
	} finally {
		bitmap.close();
	}
}
