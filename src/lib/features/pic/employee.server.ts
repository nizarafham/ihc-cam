// Karyawan dan ringkasan MCU untuk PIC (FR-PIC-010 s/d FR-PIC-012, D-75).
// medicalcitra hanya mengirim MCU dari perusahaan PIC, bukan dari PT sebelumnya (D-09, D-10).
import { ROLE } from '#lib/features/account/constants.ts';
import { grantCoversCompany } from '#lib/features/account/grants.ts';
import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import { recordViewOnce } from '#lib/features/audit/service.server.ts';
import { ringkasanClient } from '#lib/integrations/medicalcitra/index.server.ts';
import type { ActingContext, EmployeeSummary } from '#lib/integrations/medicalcitra/types.ts';
import type { Paging } from '#lib/list-query.ts';
import { auditActor, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { AppError, NotFoundError } from '#lib/server/errors.ts';
import { log } from '#lib/server/log.ts';
import { AUDIT_ACTION, AUDIT_ENTITY, EMPLOYEE_SEARCH_LIMIT } from './constants.ts';

export async function listPicCompanies(actor: Actor) {
	return listCompanyOptions(actor);
}

// Perusahaan di luar scope PIC dijawab 404 (ERR-17).
function actingFor(actor: Actor, companyId: string): ActingContext {
	const covers = actor.grants.some(
		(grant) => grant.role === ROLE.PIC && grantCoversCompany(grant, companyId)
	);
	if (!covers) throw new NotFoundError();
	return { userId: actor.userId, role: ROLE.PIC, companyId };
}

function identity(employee: EmployeeSummary) {
	return {
		registrationId: employee.registrationId,
		name: employee.name,
		employeeNumber: employee.companyEmployeeNumber,
		department: employee.department
	};
}

// null berarti medicalcitra sedang tidak bisa dihubungi; halaman menampilkan pesan, bukan error.
export async function listEmployees(
	actor: Actor,
	{ companyId, search, paging }: { companyId: string; search: string; paging: Paging },
	context: RequestContext
) {
	const acting = actingFor(actor, companyId);
	try {
		const { data, requestId } = await ringkasanClient.listEmployees(acting, {
			search,
			page: paging.page,
			perPage: paging.pageSize
		});
		await recordViewOnce({
			...auditActor(actor, { ...context, requestId }),
			actorRole: ROLE.PIC,
			action: AUDIT_ACTION.EMPLOYEE_LIST_VIEWED,
			entityType: AUDIT_ENTITY.COMPANY,
			entityId: companyId,
			companyId
		});
		const employees = data.items.map((employee) => ({
			...identity(employee),
			latestMcu: employee.latestMcu
				? { mcuDate: employee.latestMcu.mcuDate, workStatus: employee.latestMcu.workStatus }
				: null
		}));
		return { employees, total: data.total };
	} catch (cause) {
		// AppError dari klien medicalcitra sudah dicatat di klien.
		if (!(cause instanceof AppError)) log('error', 'Employee list failed', { error: cause });
		return null;
	}
}

// NIK dipakai untuk mencari identitas karyawan, karena riwayat MCU tidak memuat nama.
// BMI tidak diteruskan: hanya untuk Dokter/Perawat IHC (D-82).
export async function getEmployeeMcu(
	actor: Actor,
	{
		companyId,
		registrationId,
		employeeNumber
	}: { companyId: string; registrationId: string; employeeNumber: string },
	context: RequestContext
) {
	const acting = actingFor(actor, companyId);
	const [{ data: employees }, { data: history, requestId }] = await Promise.all([
		ringkasanClient.listEmployees(acting, {
			search: employeeNumber,
			perPage: EMPLOYEE_SEARCH_LIMIT
		}),
		ringkasanClient.getMcuHistory(acting, registrationId)
	]);
	const employee = employees.items.find((item) => item.registrationId === registrationId);
	if (!employee) throw new NotFoundError();
	await recordViewOnce({
		...auditActor(actor, { ...context, requestId }),
		actorRole: ROLE.PIC,
		action: AUDIT_ACTION.EMPLOYEE_MCU_VIEWED,
		entityType: AUDIT_ENTITY.MCU_EMPLOYEE,
		entityId: registrationId,
		companyId
	});
	return { employee: identity(employee), summaries: history.summaries };
}
