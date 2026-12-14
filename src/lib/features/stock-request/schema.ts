import { z } from 'zod';
import { ihcFilterSchema, readListQuery } from '#lib/list-query.ts';
import {
	REQUEST_MAX_ITEMS,
	REVIEW_DECISION,
	STOCK_REQUEST_STATUSES,
	type StockRequestStatus
} from './constants.ts';

const reason = z.string().trim().max(500).default('');
const quantity = z
	.number({ error: 'Isi jumlah.' })
	.int({ error: 'Isi bilangan bulat.' })
	.max(1_000_000_000);

export const requestLineSchema = z.object({
	itemId: z.number().int().positive({ error: 'Pilih item.' }),
	itemUnitId: z.number().int().positive({ error: 'Pilih satuan.' }),
	qty: quantity.positive({ error: 'Jumlah harus lebih dari 0.' })
});

export const stockRequestSchema = z.object({
	locationId: z.number().int().positive({ error: 'Pilih IHC.' }),
	note: z.string().trim().max(500).default(''),
	lines: z
		.array(requestLineSchema)
		.min(1, { error: 'Tambahkan minimal satu item.' })
		.max(REQUEST_MAX_ITEMS)
});

// Jumlah disetujui dalam satuan dasar item.
export const reviewSchema = z.object({
	decision: z.enum([REVIEW_DECISION.APPROVE, REVIEW_DECISION.REJECT]),
	reason,
	items: z.array(
		z.object({
			requestItemId: z.number().int().positive(),
			qtyApprovedBase: quantity.min(0, { error: 'Tidak boleh minus.' })
		})
	)
});

// Satu baris per batch gudang yang dipilih untuk dikirim, dalam satuan dasar.
export const shipSchema = z.object({
	reason,
	lines: z.array(
		z.object({
			requestItemId: z.number().int().positive(),
			batchId: z.number().int().positive(),
			qty: quantity.min(0, { error: 'Tidak boleh minus.' })
		})
	)
});

// Jumlah diterima per baris batch yang dikirim (D-43).
export const receiveSchema = z.object({
	lines: z.array(
		z.object({
			shipmentId: z.number().int().positive(),
			qtyReceivedBase: quantity.min(0, { error: 'Tidak boleh minus.' })
		})
	)
});

export const requestListQuerySchema = z.object({
	status: z
		.enum(STOCK_REQUEST_STATUSES as [StockRequestStatus, ...StockRequestStatus[]])
		.optional()
		.catch(undefined),
	cari: z.string().trim().max(100).default('').catch(''),
	ihc: ihcFilterSchema
});

// Dipakai daftar, ekspor Excel, dan cetak, supaya ketiganya memuat baris yang sama.
// Field query memakai .catch, jadi parse tidak pernah gagal.
export function readRequestListQuery(params: URLSearchParams) {
	const query = requestListQuerySchema.parse(Object.fromEntries(params));
	return {
		...readListQuery(params, undefined, { allowAll: true }),
		status: query.status ?? null,
		search: query.cari,
		companyId: query.ihc
	};
}

export type StockRequestInput = z.infer<typeof stockRequestSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type ShipInput = z.infer<typeof shipSchema>;
export type ReceiveInput = z.infer<typeof receiveSchema>;
