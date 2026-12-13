import { PHOTO_CONTENT_TYPE, type PhotoContentType } from './constants.ts';

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
	signature.every((byte, index) => bytes[offset + index] === byte);

// Jenis foto dibaca dari isi file, bukan dari nama atau tipe kiriman browser yang bisa dipalsukan.
export function detectPhotoType(bytes: Uint8Array): PhotoContentType | null {
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) return PHOTO_CONTENT_TYPE.JPEG;
	if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
		return PHOTO_CONTENT_TYPE.PNG;
	}
	// "RIFF" .... "WEBP"
	if (
		startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
		startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
	) {
		return PHOTO_CONTENT_TYPE.WEBP;
	}
	return null;
}
