import { z } from 'zod';
import { isoDate } from '#lib/dates.ts';
import { RECEIPT_MAX_LINES } from './constants.ts';

const optionalText = (max: number) => z.string().trim().max(max).default('');

export const supplierSchema = z.object({
	name: z.string().trim().min(1, { error: 'Nama pemasok wajib diisi.' }).max(255),
	phone: optionalText(32),
	address: optionalText(500)
});

export const supplierIdSchema = z.object({
	supplierId: z.coerce.number().int().positive()
});

export const supplierStatusSchema = supplierIdSchema.extend({
	isActive: z.enum(['true', 'false']).transform((value) => value === 'true')
});

export const receiptLineSchema = z.object({
	itemId: z.number().int().positive({ error: 'Pilih item.' }),
	itemUnitId: z.number().int().positive({ error: 'Pilih satuan.' }),
	qty: z
		.number({ error: 'Isi jumlah.' })
		.int({ error: 'Isi bilangan bulat.' })
		.positive({ error: 'Jumlah harus lebih dari 0.' })
		.max(1_000_000_000),
	batchNumber: z.string().trim().max(64).default(''),
	expiresOn: z.union([z.literal(''), isoDate]).default(''),
	// Harga beli per satuan yang dipilih (D-49). Disimpan decimal(15,2).
	unitPrice: z
		.number({ error: 'Isi harga beli.' })
		.min(0, { error: 'Harga tidak boleh minus.' })
		.max(9_999_999_999_999)
});

export const receiptSchema = z.object({
	supplierId: z.number().int().positive({ error: 'Pilih pemasok.' }),
	invoiceNumber: z.string().trim().min(1, { error: 'Nomor faktur wajib diisi.' }).max(64),
	receivedOn: isoDate,
	note: optionalText(500),
	lines: z
		.array(receiptLineSchema)
		.min(1, { error: 'Tambahkan minimal satu baris.' })
		.max(RECEIPT_MAX_LINES)
});

export const receiptListQuerySchema = z.object({
	cari: z.string().trim().max(100).default('').catch('')
});

export type SupplierInput = z.infer<typeof supplierSchema>;
export type ReceiptLineInput = z.infer<typeof receiptLineSchema>;
export type ReceiptInput = z.infer<typeof receiptSchema>;
