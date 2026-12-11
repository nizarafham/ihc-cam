import { z } from 'zod';

export const dispenseSchema = z.object({
	itemId: z.number().int().positive({ error: 'Pilih item.' }),
	itemUnitId: z.number().int().positive({ error: 'Pilih satuan.' }),
	qty: z
		.number({ error: 'Isi jumlah.' })
		.int({ error: 'Isi bilangan bulat.' })
		.positive({ error: 'Jumlah harus lebih dari 0.' })
		.max(1_000_000),
	instructions: z.string().trim().max(500).default('')
});

export const cancelDispensingSchema = z.object({
	dispensingId: z.coerce.number().int().positive(),
	reason: z.string().trim().min(1, { error: 'Alasan wajib diisi.' }).max(500)
});

export type DispenseInput = z.infer<typeof dispenseSchema>;
