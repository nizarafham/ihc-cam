// Teks notifikasi (D-83). Hanya nomor dokumen dan nama IHC: tanpa data pasien, tanpa isi alasan.
import { NOTIFICATION_KIND, type NotificationKind } from './constants.ts';

export type NotificationMessage = {
	kind: NotificationKind;
	title: string;
	body: string;
	href: string;
};

type StockDocument = { number: string; clinicName: string };

const requestHref = (number: string) => `/stok/permintaan/${encodeURIComponent(number)}`;
const returnHref = (number: string) => `/stok/retur/${encodeURIComponent(number)}`;
const withShortfall = (text: string, shortfall: number) =>
	shortfall > 0 ? `${text} · ada selisih jumlah` : text;

export function requestSubmitted({ number, clinicName }: StockDocument): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.REQUEST_SUBMITTED,
		title: 'Permintaan stok baru',
		body: `${clinicName} · ${number}`,
		href: requestHref(number)
	};
}

export function requestApproved(number: string): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.REQUEST_APPROVED,
		title: 'Permintaan stok disetujui',
		body: `${number} · menunggu dikirim`,
		href: requestHref(number)
	};
}

export function requestRejected(number: string): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.REQUEST_REJECTED,
		title: 'Permintaan stok ditolak',
		body: `${number} · buka untuk melihat alasannya`,
		href: requestHref(number)
	};
}

export function requestShipped(number: string): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.REQUEST_SHIPPED,
		title: 'Permintaan stok dikirim',
		body: `${number} · konfirmasi setelah barang sampai`,
		href: requestHref(number)
	};
}

export function requestReceived(
	{ number, clinicName }: StockDocument,
	shortfall: number
): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.REQUEST_RECEIVED,
		title: 'Kiriman stok diterima IHC',
		body: withShortfall(`${clinicName} · ${number}`, shortfall),
		href: requestHref(number)
	};
}

export function returnSent({ number, clinicName }: StockDocument): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.RETURN_SENT,
		title: 'Retur stok baru',
		body: `${clinicName} · ${number}`,
		href: returnHref(number)
	};
}

export function returnReceived(number: string, shortfall: number): NotificationMessage {
	return {
		kind: NOTIFICATION_KIND.RETURN_RECEIVED,
		title: 'Retur stok diterima gudang',
		body: withShortfall(number, shortfall),
		href: returnHref(number)
	};
}
