import { formatDateTime } from '#lib/format.ts';
import type { ListQuery } from '#lib/list-query.ts';
import { buildReport, rangeFilter, type ReportColumn } from '#lib/report.ts';
import { listAuditLogs } from './service.server.ts';

// Laporan audit log (D-81).
export async function auditLogReport(query: ListQuery) {
	const { entries, total } = await listAuditLogs(query);
	type Row = (typeof entries)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Waktu', value: (row) => formatDateTime(row.createdAt) },
		{ header: 'Pelaku', value: (row) => row.actorName ?? 'Sistem', width: 24 },
		{ header: 'Role', value: (row) => row.actorRole, width: 16 },
		{ header: 'Aksi', value: (row) => row.action, width: 28 },
		{
			header: 'Objek',
			value: (row) => `${row.entityType}:${row.entityId ?? '-'}`,
			width: 28
		},
		{ header: 'Perusahaan', value: (row) => row.companyId, width: 16 }
	];
	return buildReport({
		title: 'Audit Log',
		columns,
		rows: entries,
		total,
		paging: query.paging,
		filters: [rangeFilter('Waktu', query.range)]
	});
}
