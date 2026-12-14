import { z } from 'zod';
import { isoDate } from '#lib/dates.ts';
import { readListQuery } from '#lib/list-query.ts';
import { LEDGER_TXN_TYPE, MANUAL_TXN_TYPES, STOCK_CONDITION } from './constants.ts';

export const ADJUSTMENT_DIRECTION = { IN: 'IN', OUT: 'OUT' } as const;

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);

export const stockListQuerySchema = z.object({
	lokasi: optionalId,
	cari: z.string().trim().max(100).default('').catch(''),
	kondisi: z.enum(STOCK_CONDITION).optional().catch(undefined),
	// Saldo kurang dari angka ini, dalam satuan dasar.
	kurang: z.coerce.number().int().positive().max(1_000_000_000).optional().catch(undefined)
});

export const ledgerListQuerySchema = z.object({
	lokasi: optionalId,
	item: optionalId
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readStockQuery(params: URLSearchParams) {
	const query = stockListQuerySchema.parse(Object.fromEntries(params));
	const { paging } = readListQuery(params);
	return {
		locationId: query.lokasi,
		search: query.cari,
		condition: query.kondisi ?? null,
		below: query.kurang ?? null,
		paging
	};
}

export function readLedgerQuery(params: URLSearchParams) {
	const query = ledgerListQuerySchema.parse(Object.fromEntries(params));
	return { ...readListQuery(params), locationId: query.lokasi, itemId: query.item };
}

export const adjustmentContextQuerySchema = z.object({
	lokasi: optionalId,
	item: optionalId
});

export const stockMinimumSchema = z.object({
	locationId: z.coerce.number().int().positive(),
	minQty: z.coerce
		.number({ error: 'Isi angka.' })
		.int({ error: 'Isi bilangan bulat.' })
		.min(0, { error: 'Tidak boleh minus.' })
		.max(1_000_000_000)
});

// Stok awal selalu menambah. Pengurangan memilih batch yang ada; penambahan mengisi batch (D-48, D-58).
export const adjustmentSchema = z
	.object({
		locationId: z.number().int().positive(),
		itemId: z.number().int().positive(),
		txnType: z.enum(MANUAL_TXN_TYPES),
		direction: z.enum([ADJUSTMENT_DIRECTION.IN, ADJUSTMENT_DIRECTION.OUT]),
		itemUnitId: z.number().int().positive({ error: 'Pilih satuan.' }),
		qty: z
			.number({ error: 'Isi jumlah.' })
			.int({ error: 'Isi bilangan bulat.' })
			.positive({ error: 'Jumlah harus lebih dari 0.' })
			.max(1_000_000_000),
		batchNumber: z.string().trim().max(64).default(''),
		expiresOn: z.union([z.literal(''), isoDate]).default(''),
		batchId: z.number().int().min(0).default(0),
		reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
	})
	.superRefine((value, ctx) => {
		if (
			value.txnType === LEDGER_TXN_TYPE.OPENING_BALANCE &&
			value.direction !== ADJUSTMENT_DIRECTION.IN
		) {
			ctx.addIssue({
				code: 'custom',
				path: ['direction'],
				message: 'Stok awal selalu menambah stok.'
			});
		}
	});

export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
export type StockMinimumInput = z.infer<typeof stockMinimumSchema>;
