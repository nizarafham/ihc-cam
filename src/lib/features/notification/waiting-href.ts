import { resolve } from '$app/paths';
import { todayInJakarta } from '#lib/dates.ts';
import { ENCOUNTER_STATUS } from '#lib/features/encounter/constants.ts';
import { STOCK_REQUEST_STATUS } from '#lib/features/stock-request/constants.ts';
import { STOCK_RETURN_STATUS } from '#lib/features/stock-return/constants.ts';
import { LIST_PARAM } from '#lib/list-query.ts';
import type { WaitingKind } from './constants.ts';

// Daftar yang sudah disaring, supaya isinya sama dengan angkanya.
const LIST_HREF: Record<WaitingKind, () => string> = {
	DOCTOR_QUEUE: () => `${resolve('/(app)/kunjungan')}?status=${ENCOUNTER_STATUS.WAITING_DOCTOR}`,
	FOLLOW_UP_DUE: () =>
		`${resolve('/(app)/kunjungan/follow-up')}?${LIST_PARAM.UNTIL}=${todayInJakarta()}`,
	SHIPMENT_TO_RECEIVE: () =>
		`${resolve('/(app)/stok/permintaan')}?status=${STOCK_REQUEST_STATUS.SHIPPED}`,
	REQUEST_TO_REVIEW: () =>
		`${resolve('/(app)/stok/permintaan')}?status=${STOCK_REQUEST_STATUS.SUBMITTED}`,
	REQUEST_TO_SHIP: () =>
		`${resolve('/(app)/stok/permintaan')}?status=${STOCK_REQUEST_STATUS.APPROVED}`,
	RETURN_TO_RECEIVE: () => `${resolve('/(app)/stok/retur')}?status=${STOCK_RETURN_STATUS.SENT}`,
	LOW_STOCK: () => resolve('/(app)/stok/menipis'),
	EXPIRING_STOCK: () => resolve('/(app)/stok/kedaluwarsa')
};

export const waitingHref = (kind: WaitingKind): string => LIST_HREF[kind]();
