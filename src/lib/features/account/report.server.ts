import type { Paging } from '#lib/list-query.ts';
import { activeText, buildReport, textFilter, type ReportColumn } from '#lib/report.ts';
import type { Actor } from '#lib/server/authz.ts';
import { ROLE_LABEL } from './constants.ts';
import { listClinicPage, listUsers } from './service.server.ts';

// Laporan daftar pengguna dan IHC (D-81).

export async function userReport(actor: Actor, query: Parameters<typeof listUsers>[1]) {
	const { users, total } = await listUsers(actor, query);
	type Row = (typeof users)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'Email', value: (row) => row.email, width: 32 },
		{
			header: 'Akses',
			value: (row) =>
				row.access
					.map(
						(access) =>
							`${ROLE_LABEL[access.role]}${access.companyName ? ` · ${access.companyName}` : ''}`
					)
					.join('; '),
			width: 40
		},
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({
		title: 'Pengguna',
		columns,
		rows: users,
		total,
		paging: query.paging,
		filters: [textFilter('Nama atau email', query.search)]
	});
}

export async function clinicReport(paging: Paging) {
	const { clinics, total } = await listClinicPage(paging);
	type Row = (typeof clinics)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'ID perusahaan', value: (row) => row.companyId, width: 16 },
		{ header: 'Perusahaan', value: (row) => row.companyName, width: 28 },
		{ header: 'IHC', value: (row) => row.name, width: 28 },
		{ header: 'Status', value: (row) => activeText(row.isActive), width: 10 }
	];
	return buildReport({ title: 'Daftar IHC', columns, rows: clinics, total, paging });
}
