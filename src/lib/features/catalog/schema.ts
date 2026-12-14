import { z } from 'zod';
import { readListQuery } from '#lib/list-query.ts';
import { ITEM_TYPES, MAX_PHOTO_BYTES, PHOTO_CONTENT_TYPES, type ItemType } from './constants.ts';

const optionalText = (max: number) => z.string().trim().max(max).default('');

export const unitSchema = z.object({
	name: z.string().trim().min(1, { error: 'Nama satuan wajib diisi.' }).max(32)
});

export const unitStatusSchema = z.object({
	unitId: z.coerce.number().int().positive(),
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const itemSchema = z.object({
	itemType: z.enum(ITEM_TYPES as [ItemType, ...ItemType[]], { error: 'Pilih jenis item.' }),
	code: z.string().trim().min(1, { error: 'Kode wajib diisi.' }).max(32),
	name: z.string().trim().min(1, { error: 'Nama wajib diisi.' }).max(255),
	genericName: optionalText(255),
	dosageForm: optionalText(64),
	strength: optionalText(64),
	category: optionalText(64),
	baseUnitId: z.number().int().positive({ error: 'Pilih satuan dasar.' }),
	requiresBatch: z.boolean().default(false)
});

export const itemStatusSchema = z.object({
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

// Faktor 1 hanya untuk satuan dasar, yang dibuat otomatis bersama item.
export const itemUnitSchema = z.object({
	unitId: z.number().int().positive({ error: 'Pilih satuan.' }),
	factor: z
		.number()
		.int({ error: 'Isi bilangan bulat.' })
		.min(2, { error: 'Satuan konversi minimal berisi 2 satuan dasar.' })
		.max(1_000_000)
});

export const itemUnitIdSchema = z.object({
	itemUnitId: z.coerce.number().int().positive()
});

// Tipe file dari browser hanya dicek awal; server memeriksa isi filenya (D-78).
export const itemPhotoSchema = z.object({
	photo: z
		.file({ error: 'Pilih foto.' })
		.min(1, { error: 'Pilih foto.' })
		.max(MAX_PHOTO_BYTES, { error: 'Foto maksimal 200 KB.' })
		.mime([...PHOTO_CONTENT_TYPES], { error: 'Foto harus JPG, PNG, atau WebP.' })
});

// Harga per satuan dasar dalam rupiah (D-72). Disimpan decimal(15,2).
export const companyPriceSchema = z.object({
	companyId: z.string().min(1).max(64),
	unitPrice: z.coerce
		.number({ error: 'Isi harga.' })
		.min(0, { error: 'Harga tidak boleh minus.' })
		.max(9_999_999_999_999)
});

export const itemListQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch(''),
	jenis: z
		.enum(['', ...ITEM_TYPES])
		.default('')
		.catch('')
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readItemListQuery(params: URLSearchParams) {
	const { cari, jenis } = itemListQuerySchema.parse(Object.fromEntries(params));
	const { paging } = readListQuery(params);
	return { search: cari, itemType: jenis || null, paging };
}

export type UnitInput = z.infer<typeof unitSchema>;
export type ItemInput = z.infer<typeof itemSchema>;
export type ItemUnitInput = z.infer<typeof itemUnitSchema>;
export type CompanyPriceInput = z.infer<typeof companyPriceSchema>;
export type ItemPhotoInput = z.infer<typeof itemPhotoSchema>;
