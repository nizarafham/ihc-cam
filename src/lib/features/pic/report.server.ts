import { ROLE } from '#lib/features/account/constants.ts';
import { OUTCOME_LABEL } from '#lib/features/encounter/constants.ts';
import { WORK_STATUS_LABEL } from '#lib/features/encounter/fitness.ts';
import { formatCalendarDate, formatDateTime } from '#lib/format.ts';
import type { ListQuery, Paging } from '#lib/list-query.ts';
import {
	buildReport,
	rangeFilter,
	REPORT,
	textFilter,
	type Report,
	type ReportColumn,
	type ReportFormat,
	type ReportName
} from '#lib/report.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { ExternalServiceError, NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import { listEmployees, listPicCompanies } from './employee.server.ts';
import { listPicVisits, picCompanyIds } from './visit.server.ts';

// Laporan daftar untuk PIC (D-81). Isinya sama dengan yang boleh dilihat PIC di layar (D-75).

type DownloadContext = RequestContext & { format: ReportFormat };

// Setiap unduhan dicatat dengan pelaku, waktu, dan dokumennya (FR-PIC-013, AC-IHC-11).
// Tidak dibatasi sekali per 30 menit seperti catatan lihat: unduhan ulang tetap tercatat.
async function recordDownload(
	actor: Actor,
	context: DownloadContext,
	{ name, report, companyIds }: { name: ReportName; report: Report; companyIds: string[] }
) {
	await recordAudit(db, {
		...auditActor(actor, context),
		actorRole: ROLE.PIC,
		action: AUDIT_ACTION.REPORT_DOWNLOADED,
		entityType: AUDIT_ENTITY.COMPANY,
		entityId: companyIds.join(','),
		companyId: companyIds.length === 1 ? (companyIds[0] ?? null) : null,
		after: {
			report: name,
			format: context.format,
			filters: report.filters,
			page: report.pageText,
			rows: report.rows.length
		}
	});
}

export async function employeeReport(
	actor: Actor,
	query: { companyId: string; search: string; paging: Paging },
	context: DownloadContext
) {
	const companies = await listPicCompanies(actor);
	const company = companies.find((row) => row.companyId === query.companyId) ?? companies[0];
	if (!company) throw new NotFoundError();
	const result = await listEmployees(
		actor,
		{ companyId: company.companyId, search: query.search, paging: query.paging },
		context
	);
	if (!result) throw new ExternalServiceError();

	type Row = (typeof result.employees)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nama', value: (row) => row.name, width: 28 },
		{ header: 'NIK', value: (row) => row.employeeNumber, width: 16 },
		{ header: 'Departemen', value: (row) => row.department },
		{
			header: 'MCU terakhir',
			value: (row) => (row.latestMcu ? formatCalendarDate(row.latestMcu.mcuDate) : 'Belum ada')
		},
		{
			header: 'Status kerja',
			value: (row) => {
				const status = row.latestMcu?.workStatus;
				if (!row.latestMcu) return null;
				return status ? WORK_STATUS_LABEL[status] : 'Kategori belum diisi';
			},
			width: 24
		}
	];
	const report = buildReport({
		title: 'Karyawan',
		columns,
		rows: result.employees,
		total: result.total,
		paging: query.paging,
		filters: [
			{ label: 'Perusahaan', value: company.companyName },
			textFilter('NIK atau nama', query.search)
		]
	});
	await recordDownload(actor, context, {
		name: REPORT.PIC_EMPLOYEES,
		report,
		companyIds: [company.companyId]
	});
	return report;
}

export async function picVisitReport(
	actor: Actor,
	query: ListQuery & { search: string },
	context: DownloadContext
) {
	const { visits, total } = await listPicVisits(actor, query, context);
	type Row = (typeof visits)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nama karyawan', value: (row) => row.patientName, width: 28 },
		{ header: 'NIK', value: (row) => row.employeeNumber, width: 16 },
		{ header: 'Departemen', value: (row) => row.department },
		{ header: 'Mulai', value: (row) => formatDateTime(row.checkedInAt) },
		{ header: 'Selesai', value: (row) => row.endedAt && formatDateTime(row.endedAt) },
		{ header: 'Hasil', value: (row) => (row.outcome ? OUTCOME_LABEL[row.outcome] : null) },
		{ header: 'Istirahat (hari)', value: (row) => row.rest?.restDays ?? null, width: 16 },
		{
			header: 'Masa istirahat',
			value: (row) =>
				row.rest
					? `${formatCalendarDate(row.rest.restFrom)} s.d. ${formatCalendarDate(row.rest.restUntil)}`
					: null,
			width: 28
		}
	];
	const report = buildReport({
		title: 'Kunjungan IHC',
		columns,
		rows: visits,
		total,
		paging: query.paging,
		filters: [textFilter('NIK atau nama', query.search), rangeFilter('Tanggal', query.range)]
	});
	await recordDownload(actor, context, {
		name: REPORT.PIC_VISITS,
		report,
		companyIds: picCompanyIds(actor)
	});
	return report;
}
