import { todayInJakarta } from '#lib/dates.ts';
import { companyNameFor } from '#lib/features/account/service.server.ts';
import { getPatient } from '#lib/features/patient/service.server.ts';
import { formatCalendarDate, formatDateTime, formatDuration } from '#lib/format.ts';
import type { ListQuery } from '#lib/list-query.ts';
import { buildReport, rangeFilter, textFilter, type ReportColumn } from '#lib/report.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import {
	ENCOUNTER_STATUS_LABEL,
	OUTCOME_LABEL,
	TRIAGE_FILTER_NONE,
	TRIAGE_LABEL,
	type EncounterStatus,
	type Outcome,
	type Triage,
	type TriageFilter
} from './constants.ts';
import { listOpenFollowUps } from './follow-up.server.ts';
import {
	listPatientVisits,
	listQueue,
	listVisitHistory,
	type QueueQuery,
	type VisitHistoryQuery
} from './service.server.ts';

// Laporan daftar kunjungan (D-81). Kolom pasien dipecah per isi supaya mudah disaring di Excel.

type Visit = {
	number: string;
	patientName: string;
	employeeNumber: string | null;
	department: string | null;
	isWorkAccident: boolean;
	clinicName: string;
};

const visitColumns: ReportColumn<Visit>[] = [
	{ header: 'Nomor kunjungan', value: (row) => row.number, width: 28 },
	{ header: 'Nama pasien', value: (row) => row.patientName, width: 28 },
	{ header: 'NIK', value: (row) => row.employeeNumber, width: 16 },
	{ header: 'Departemen', value: (row) => row.department },
	{ header: 'Kecelakaan kerja', value: (row) => (row.isWorkAccident ? 'Ya' : null), width: 16 },
	{ header: 'IHC', value: (row) => row.clinicName, width: 24 }
];

const statusText = (status: string) => ENCOUNTER_STATUS_LABEL[status as EncounterStatus];

type EndedVisit = {
	checkedInAt: Date;
	endedAt: Date | null;
	outcome: string | null;
	status: string;
	doctorName: string | null;
};

const endColumns: ReportColumn<EndedVisit>[] = [
	{ header: 'Mulai', value: (row) => formatDateTime(row.checkedInAt) },
	{ header: 'Selesai', value: (row) => (row.endedAt ? formatDateTime(row.endedAt) : null) },
	{
		header: 'Lama di IHC',
		value: (row) =>
			row.endedAt ? formatDuration(row.endedAt.getTime() - row.checkedInAt.getTime()) : null,
		width: 14
	},
	{
		header: 'Hasil',
		value: (row) => (row.outcome ? OUTCOME_LABEL[row.outcome as Outcome] : statusText(row.status))
	},
	{ header: 'Dokter', value: (row) => row.doctorName, width: 24 }
];

function triageText(triage: TriageFilter) {
	return triage === TRIAGE_FILTER_NONE ? 'Belum ditriase' : TRIAGE_LABEL[triage];
}

export async function queueReport(actor: Actor, query: QueueQuery) {
	const now = new Date();
	const [{ encounters, total }, clinicName] = await Promise.all([
		listQueue(actor, query),
		companyNameFor(actor, query.companyId)
	]);
	type Row = (typeof encounters)[number];
	const columns: ReportColumn<Row>[] = [
		{
			header: 'Triase',
			value: (row) => (row.triage ? TRIAGE_LABEL[row.triage as Triage] : 'Belum'),
			width: 16
		},
		...visitColumns,
		{ header: 'Status', value: (row) => statusText(row.status) },
		{ header: 'Dokter', value: (row) => row.doctorName, width: 24 },
		{ header: 'Datang', value: (row) => formatDateTime(row.checkedInAt) },
		{
			header: 'Lama di IHC',
			value: (row) => formatDuration(now.getTime() - row.checkedInAt.getTime()),
			width: 14
		}
	];
	return buildReport({
		title: 'Kunjungan',
		columns,
		rows: encounters,
		total,
		paging: query.paging,
		filters: [
			textFilter('Triase', query.triage && triageText(query.triage)),
			textFilter('Status', query.status && statusText(query.status)),
			textFilter('IHC', clinicName),
			rangeFilter('Tanggal datang', query.range)
		]
	});
}

export async function visitHistoryReport(actor: Actor, query: VisitHistoryQuery) {
	const [{ visits, total }, clinicName] = await Promise.all([
		listVisitHistory(actor, query),
		companyNameFor(actor, query.companyId)
	]);
	type Row = (typeof visits)[number];
	const columns: ReportColumn<Row>[] = [...visitColumns, ...endColumns];
	return buildReport({
		title: 'Riwayat Kunjungan',
		columns,
		rows: visits,
		total,
		paging: query.paging,
		filters: [
			textFilter('NIK atau nama', query.search),
			textFilter('Status', query.status && statusText(query.status)),
			textFilter('Hasil', query.outcome && OUTCOME_LABEL[query.outcome]),
			textFilter('IHC', clinicName),
			rangeFilter('Tanggal mulai', query.range)
		]
	});
}

// Tabel kunjungan di halaman detail pasien. Data pasien ditulis sekali di bagian atas.
export async function patientVisitReport(
	actor: Actor,
	patientId: number,
	query: ListQuery,
	context: RequestContext
) {
	const [patient, { visits, total }] = await Promise.all([
		getPatient(actor, patientId, context),
		listPatientVisits(actor, patientId, query)
	]);
	type Row = (typeof visits)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Nomor kunjungan', value: (row) => row.number, width: 28 },
		{ header: 'IHC', value: (row) => row.clinicName, width: 24 },
		{ header: 'Kecelakaan kerja', value: (row) => (row.isWorkAccident ? 'Ya' : null), width: 16 },
		...endColumns
	];
	return buildReport({
		title: 'Riwayat Kunjungan Pasien',
		columns,
		rows: visits,
		total,
		paging: query.paging,
		filters: [
			{ label: 'Pasien', value: patient.name },
			textFilter('NIK', patient.employeeNumber),
			rangeFilter('Tanggal mulai', query.range)
		]
	});
}

export async function followUpReport(actor: Actor, query: ListQuery) {
	const today = todayInJakarta();
	const { followUps, total } = await listOpenFollowUps(actor, query);
	type Row = (typeof followUps)[number];
	const columns: ReportColumn<Row>[] = [
		{ header: 'Tanggal kontrol', value: (row) => formatCalendarDate(row.dueOn) },
		{
			header: 'Keterangan',
			value: (row) => (row.dueOn < today ? 'Lewat tanggal' : null),
			width: 14
		},
		{ header: 'Nama pasien', value: (row) => row.patientName, width: 28 },
		{ header: 'NIK', value: (row) => row.employeeNumber, width: 16 },
		{ header: 'IHC', value: (row) => row.clinicName, width: 24 },
		{ header: 'Kunjungan asal', value: (row) => row.encounterNumber, width: 28 }
	];
	return buildReport({
		title: 'Jadwal Kontrol',
		columns,
		rows: followUps,
		total,
		paging: query.paging,
		filters: [rangeFilter('Tanggal kontrol', query.range)]
	});
}
