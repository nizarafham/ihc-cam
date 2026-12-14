import { readListQuery } from '#lib/list-query.ts';

// Dipakai daftar dan laporannya (D-81). Audit log terus bertambah, jadi tanpa pilihan "Semua".
export function readAuditLogQuery(params: URLSearchParams) {
	return readListQuery(params, undefined, { allowAll: false });
}
