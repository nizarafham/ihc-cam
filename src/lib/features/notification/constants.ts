import type { PageRouteId } from '$app/types';
import { EXPIRY_WARNING_DAYS } from '#lib/features/inventory/constants.ts';

export const NOTIFICATION_KIND = {
	REQUEST_SUBMITTED: 'REQUEST_SUBMITTED',
	REQUEST_APPROVED: 'REQUEST_APPROVED',
	REQUEST_REJECTED: 'REQUEST_REJECTED',
	REQUEST_SHIPPED: 'REQUEST_SHIPPED',
	REQUEST_RECEIVED: 'REQUEST_RECEIVED',
	RETURN_SENT: 'RETURN_SENT',
	RETURN_RECEIVED: 'RETURN_RECEIVED'
} as const;

export type NotificationKind = (typeof NOTIFICATION_KIND)[keyof typeof NOTIFICATION_KIND];

// Sudah terhitung di WAITING_WORK, jadi tidak dihitung lagi di lonceng. Angka menu lebih tepat:
// ikut hilang jika orang lain sudah memprosesnya.
export const WAITING_COUNTED_KINDS: readonly NotificationKind[] = [
	NOTIFICATION_KIND.REQUEST_SUBMITTED,
	NOTIFICATION_KIND.REQUEST_SHIPPED,
	NOTIFICATION_KIND.RETURN_SENT
];

// Pekerjaan yang menunggu tindakan user. Dihitung dari datanya, bukan disimpan, jadi hanya hilang
// setelah dikerjakan (D-83). `route` adalah menu sidebar yang menampilkan angkanya.
export const WAITING_WORK = {
	DOCTOR_QUEUE: { label: 'Pasien menunggu dokter', route: '/(app)/kunjungan' },
	FOLLOW_UP_DUE: { label: 'Kontrol jatuh tempo', route: '/(app)/kunjungan/follow-up' },
	SHIPMENT_TO_RECEIVE: {
		label: 'Kiriman dari Farmasi CAM belum dikonfirmasi diterima',
		route: '/(app)/stok/permintaan'
	},
	REQUEST_TO_REVIEW: {
		label: 'Permintaan stok belum disetujui atau ditolak',
		route: '/(app)/stok/permintaan'
	},
	REQUEST_TO_SHIP: {
		label: 'Permintaan stok disetujui, belum dikirim',
		route: '/(app)/stok/permintaan'
	},
	RETURN_TO_RECEIVE: {
		label: 'Retur dari IHC belum dikonfirmasi diterima',
		route: '/(app)/stok/retur'
	},
	LOW_STOCK: { label: 'Stok menipis', route: '/(app)/stok' },
	EXPIRING_STOCK: {
		label: `Stok sudah kedaluwarsa atau kedaluwarsa dalam ${EXPIRY_WARNING_DAYS} hari`,
		route: '/(app)/stok'
	}
} as const satisfies Record<string, { label: string; route: PageRouteId }>;

export type WaitingKind = keyof typeof WAITING_WORK;
export type WaitingWork = { kind: WaitingKind; total: number };

export type NotificationSummary = { unread: number; waiting: WaitingWork[] };

export const REFRESH_INTERVAL_MS = 60_000;
