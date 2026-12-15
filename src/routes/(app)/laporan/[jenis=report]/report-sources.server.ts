import { resolve } from '$app/paths';
import { ROLE, ROLES_MANAGING_USERS, type Role } from '#lib/features/account/constants.ts';
import { clinicReport, userReport } from '#lib/features/account/report.server.ts';
import { readUserListQuery } from '#lib/features/account/schema.ts';
import { auditLogReport } from '#lib/features/audit/report.server.ts';
import { recordReportDownload } from '#lib/features/audit/service.server.ts';
import { readAuditLogQuery } from '#lib/features/audit/schema.ts';
import { CATALOG_MANAGER_ROLES, ITEM_DETAIL_LIST } from '#lib/features/catalog/constants.ts';
import { itemPriceReport, itemReport, unitReport } from '#lib/features/catalog/report.server.ts';
import { readItemListQuery } from '#lib/features/catalog/schema.ts';
import {
	followUpReport,
	patientVisitReport,
	queueReport,
	visitHistoryReport
} from '#lib/features/encounter/report.server.ts';
import { readQueueQuery, readVisitHistoryQuery } from '#lib/features/encounter/schema.ts';
import { STOCK_MANAGER_ROLES, STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
import {
	expiringStockReport,
	itemMinimumReport,
	ledgerReport,
	lowStockReport,
	stockReport
} from '#lib/features/inventory/report.server.ts';
import { readLedgerQuery, readStockQuery } from '#lib/features/inventory/schema.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { PIC_ROLES } from '#lib/features/pic/constants.ts';
import { employeeReport, picVisitReport } from '#lib/features/pic/report.server.ts';
import { readEmployeeListQuery, readPicVisitQuery } from '#lib/features/pic/schema.ts';
import { PROCEDURE_MANAGER_ROLES } from '#lib/features/procedure/constants.ts';
import { procedurePriceReport, procedureReport } from '#lib/features/procedure/report.server.ts';
import { readProcedureListQuery } from '#lib/features/procedure/schema.ts';
import {
	RECEIPT_VIEWER_ROLES,
	SUPPLIER_MANAGER_ROLES
} from '#lib/features/purchasing/constants.ts';
import { receiptReport, supplierReport } from '#lib/features/purchasing/report.server.ts';
import { readReceiptListQuery } from '#lib/features/purchasing/schema.ts';
import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { requestReport } from '#lib/features/stock-request/report.server.ts';
import { readRequestListQuery } from '#lib/features/stock-request/schema.ts';
import { RETURN_VIEWER_ROLES } from '#lib/features/stock-return/constants.ts';
import { returnReport } from '#lib/features/stock-return/report.server.ts';
import { readReturnListQuery } from '#lib/features/stock-return/schema.ts';
import { readListQuery, readSearchListQuery } from '#lib/list-query.ts';
import {
	REPORT,
	REPORT_OWNER_PARAM,
	type Report,
	type ReportFormat,
	type ReportName
} from '#lib/report.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import { requireRole, type Actor } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { idParam } from '#lib/server/params.ts';

// Setiap laporan memakai role, pembaca query, dan service yang sama dengan halaman daftarnya,
// jadi isi dan hak aksesnya ikut daftar itu (D-81).
type ReportSource = {
	roles: Role | readonly Role[];
	// Halaman asal, untuk tombol kembali di halaman cetak.
	listHref: (params: URLSearchParams) => string;
	build: (actor: Actor, params: URLSearchParams, context: RequestContext) => Promise<Report>;
};

// Id yang tidak valid dijawab 404, sama seperti halaman detailnya.
const ownerId = (params: URLSearchParams) => idParam(params.get(REPORT_OWNER_PARAM) ?? '');

const REPORT_SOURCES: Record<ReportName, ReportSource> = {
	[REPORT.VISIT_QUEUE]: {
		roles: RECORD_VIEWER_ROLES,
		listHref: () => resolve('/(app)/kunjungan'),
		build: (actor, params) => queueReport(actor, readQueueQuery(params))
	},
	[REPORT.VISIT_HISTORY]: {
		roles: RECORD_VIEWER_ROLES,
		listHref: () => resolve('/(app)/kunjungan/riwayat'),
		build: (actor, params) => visitHistoryReport(actor, readVisitHistoryQuery(params))
	},
	[REPORT.FOLLOW_UP]: {
		roles: RECORD_VIEWER_ROLES,
		listHref: () => resolve('/(app)/kunjungan/follow-up'),
		build: (actor, params) => followUpReport(actor, readListQuery(params))
	},
	[REPORT.PIC_EMPLOYEES]: {
		roles: PIC_ROLES,
		listHref: () => resolve('/(app)/pic/karyawan'),
		build: (actor, params, context) => employeeReport(actor, readEmployeeListQuery(params), context)
	},
	[REPORT.PIC_VISITS]: {
		roles: PIC_ROLES,
		listHref: () => resolve('/(app)/pic/kunjungan'),
		build: (actor, params, context) => picVisitReport(actor, readPicVisitQuery(params), context)
	},
	[REPORT.ITEMS]: {
		roles: CATALOG_MANAGER_ROLES,
		listHref: () => resolve('/(app)/obat'),
		build: (_actor, params) => itemReport(readItemListQuery(params))
	},
	[REPORT.UNITS]: {
		roles: CATALOG_MANAGER_ROLES,
		listHref: () => resolve('/(app)/obat/satuan'),
		build: (_actor, params) => unitReport(readListQuery(params).paging)
	},
	[REPORT.PROCEDURES]: {
		roles: PROCEDURE_MANAGER_ROLES,
		listHref: () => resolve('/(app)/tindakan'),
		build: (_actor, params) => procedureReport(readProcedureListQuery(params))
	},
	[REPORT.STOCK]: {
		roles: STOCK_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok'),
		build: (actor, params) => stockReport(actor, readStockQuery(params))
	},
	[REPORT.LOW_STOCK]: {
		roles: STOCK_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok/menipis'),
		build: (actor, params) => lowStockReport(actor, readListQuery(params).paging)
	},
	[REPORT.EXPIRING_STOCK]: {
		roles: STOCK_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok/kedaluwarsa'),
		build: (actor, params) => expiringStockReport(actor, readListQuery(params).paging)
	},
	[REPORT.LEDGER]: {
		roles: STOCK_MANAGER_ROLES,
		listHref: () => resolve('/(app)/stok/riwayat'),
		build: (actor, params) => ledgerReport(actor, readLedgerQuery(params))
	},
	[REPORT.SUPPLIERS]: {
		roles: SUPPLIER_MANAGER_ROLES,
		listHref: () => resolve('/(app)/stok/pemasok'),
		build: (_actor, params) => supplierReport(readListQuery(params).paging)
	},
	[REPORT.RECEIPTS]: {
		roles: RECEIPT_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok/penerimaan'),
		build: (_actor, params) => receiptReport(readReceiptListQuery(params))
	},
	[REPORT.STOCK_REQUESTS]: {
		roles: REQUEST_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok/permintaan'),
		build: (actor, params) => requestReport(actor, readRequestListQuery(params))
	},
	[REPORT.STOCK_RETURNS]: {
		roles: RETURN_VIEWER_ROLES,
		listHref: () => resolve('/(app)/stok/retur'),
		build: (actor, params) => returnReport(actor, readReturnListQuery(params))
	},
	[REPORT.USERS]: {
		roles: ROLES_MANAGING_USERS,
		listHref: () => resolve('/(app)/admin/pengguna'),
		build: (actor, params) => userReport(actor, readUserListQuery(params))
	},
	[REPORT.CLINICS]: {
		roles: ROLE.SUPERADMIN,
		listHref: () => resolve('/(app)/admin/ihc'),
		build: (_actor, params) => clinicReport(readListQuery(params).paging)
	},
	[REPORT.AUDIT_LOG]: {
		roles: ROLE.SUPERADMIN,
		listHref: () => resolve('/(app)/admin/audit'),
		build: (_actor, params) => auditLogReport(readAuditLogQuery(params))
	},
	[REPORT.ITEM_MINIMUMS]: {
		roles: CATALOG_MANAGER_ROLES,
		listHref: (params) => resolve('/(app)/obat/[id]', { id: String(ownerId(params)) }),
		build: (actor, params) =>
			itemMinimumReport(
				actor,
				ownerId(params),
				readSearchListQuery(params, ITEM_DETAIL_LIST.MINIMUM)
			)
	},
	[REPORT.ITEM_PRICES]: {
		roles: CATALOG_MANAGER_ROLES,
		listHref: (params) => resolve('/(app)/obat/[id]', { id: String(ownerId(params)) }),
		build: (actor, params) =>
			itemPriceReport(actor, ownerId(params), readSearchListQuery(params, ITEM_DETAIL_LIST.PRICE))
	},
	[REPORT.PROCEDURE_PRICES]: {
		roles: PROCEDURE_MANAGER_ROLES,
		listHref: (params) => resolve('/(app)/tindakan/[id]', { id: String(ownerId(params)) }),
		build: (actor, params) => procedurePriceReport(actor, ownerId(params))
	},
	[REPORT.PATIENT_VISITS]: {
		roles: RECORD_VIEWER_ROLES,
		listHref: (params) => resolve('/(app)/kunjungan/pasien/[id]', { id: String(ownerId(params)) }),
		build: (actor, params, context) =>
			patientVisitReport(actor, ownerId(params), readListQuery(params), context)
	}
};

type ReportRequest = { locals: App.Locals; params: { jenis: ReportName }; url: URL };

// Dipakai halaman cetak dan file Excel, supaya hak akses dan pencatatannya sama (D-81, D-88).
export async function openReport({ locals, params, url }: ReportRequest, format: ReportFormat) {
	const source = REPORT_SOURCES[params.jenis];
	const actor = requireRole(locals, source.roles);
	const context = { requestId: locals.requestId };
	const report = await withHttpErrors(() => source.build(actor, url.searchParams, context));
	await recordReportDownload(actor, context, {
		name: params.jenis,
		format,
		ownerId: url.searchParams.get(REPORT_OWNER_PARAM),
		report
	});
	return { report, listHref: source.listHref(url.searchParams) };
}
