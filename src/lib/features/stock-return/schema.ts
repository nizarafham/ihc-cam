import { z } from 'zod';
import { ihcFilterSchema, readListQuery } from '#lib/list-query.ts';
import { RETURN_MAX_LINES, STOCK_RETURN_STATUSES, type StockReturnStatus } from './constants.ts';

const quantity = z
	.number({ error: 'Isi jumlah.' })
	.int({ error: 'Isi bilangan bulat.' })
	.min(0, { error: 'Tidak boleh minus.' })
	.max(1_000_000_000);

// Satu baris per batch bersaldo di klinik; baris dengan jumlah 0 diabaikan. Jumlah dalam satuan dasar.
export const stockReturnSchema = z.object({
	locationId: z.number().int().positive({ error: 'Pilih IHC.' }),
	reason: z.string().trim().min(1, { error: 'Alasan retur wajib diisi.' }).max(500),
	lines: z
		.array(
			z.object({
				itemId: z.number().int().positive(),
				batchId: z.number().int().positive(),
				qty: quantity
			})
		)
		.max(RETURN_MAX_LINES)
});

export const receiveReturnSchema = z.object({
	lines: z.array(
		z.object({
			lineId: z.number().int().positive(),
			qtyReceivedBase: quantity
		})
	)
});

export const returnListQuerySchema = z.object({
	status: z
		.enum(STOCK_RETURN_STATUSES as [StockReturnStatus, ...StockReturnStatus[]])
		.optional()
		.catch(undefined),
	cari: z.string().trim().max(100).default('').catch(''),
	ihc: ihcFilterSchema
});

// Dipakai daftar dan laporannya (D-81), supaya keduanya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readReturnListQuery(params: URLSearchParams) {
	const query = returnListQuerySchema.parse(Object.fromEntries(params));
	return {
		...readListQuery(params),
		status: query.status ?? null,
		search: query.cari,
		companyId: query.ihc
	};
}

export const returnContextQuerySchema = z.object({
	lokasi: z.coerce.number().int().positive().optional().catch(undefined)
});

export type StockReturnInput = z.infer<typeof stockReturnSchema>;
export type ReceiveReturnInput = z.infer<typeof receiveReturnSchema>;
