import { describe, expect, it } from 'vitest';
import { PHOTO_CONTENT_TYPE } from './constants.ts';
import { detectPhotoType } from './photo-type.ts';

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

describe('detectPhotoType (D-78)', () => {
	it('mengenali JPG, PNG, dan WebP dari isi file', () => {
		expect(detectPhotoType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(PHOTO_CONTENT_TYPE.JPEG);
		expect(detectPhotoType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(
			PHOTO_CONTENT_TYPE.PNG
		);
		expect(detectPhotoType(bytes(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBPVP8 ')))).toBe(
			PHOTO_CONTENT_TYPE.WEBP
		);
	});

	it('menolak file lain walaupun namanya berakhiran .jpg', () => {
		expect(detectPhotoType(bytes(...ascii('<svg xmlns=')))).toBeNull();
		expect(detectPhotoType(bytes(...ascii('%PDF-1.7')))).toBeNull();
		expect(detectPhotoType(bytes())).toBeNull();
	});
});
