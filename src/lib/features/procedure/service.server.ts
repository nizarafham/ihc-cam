import { listWindow, type Paging } from '#lib/list-query.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import type { Actor } from '#lib/server/authz.ts';
import { db } from '#lib/server/db/index.ts';
import { isDuplicateKeyError } from '#lib/server/db/errors.ts';
import { ConflictError, NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';
import type { ProcedureInput } from './schema.ts';

export async function listProcedurePage({ search, paging }: { search: string; paging: Paging }) {
	const [procedures, total] = await Promise.all([
		repository.listProcedurePage(db, { search, ...listWindow(paging) }),
		repository.countProcedures(db, search)
	]);
	return { procedures, total };
}

// Pilihan tindakan saat mencatat kunjungan.
export async function listProcedureOptions() {
	return repository.listActiveProcedures(db);
}

export async function getProcedure(procedureId: number) {
	const procedure = await repository.findProcedureById(db, procedureId);
	if (!procedure) throw new NotFoundError();
	return procedure;
}

function rethrowDuplicateCode(cause: unknown): never {
	if (isDuplicateKeyError(cause)) {
		throw new ConflictError('Kode tindakan sudah dipakai.', { cause });
	}
	throw cause;
}

export async function createProcedure(
	actor: Actor,
	input: ProcedureInput,
	context: RequestContext
): Promise<void> {
	try {
		await db.transaction(async (tx) => {
			const procedureId = await repository.insertProcedure(tx, input, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PROCEDURE_CREATED,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(procedureId),
				after: input
			});
		});
	} catch (cause) {
		rethrowDuplicateCode(cause);
	}
}

export async function updateProcedure(
	actor: Actor,
	procedureId: number,
	input: ProcedureInput,
	context: RequestContext
): Promise<void> {
	try {
		await db.transaction(async (tx) => {
			const before = await repository.findProcedureById(tx, procedureId);
			if (!before) throw new NotFoundError();
			await repository.updateProcedure(tx, procedureId, input, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PROCEDURE_UPDATED,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(procedureId),
				before: { code: before.code, name: before.name },
				after: input
			});
		});
	} catch (cause) {
		rethrowDuplicateCode(cause);
	}
}

// Tindakan tidak dihapus; yang nonaktif tidak bisa dipilih di kunjungan baru.
export async function setProcedureActive(
	actor: Actor,
	procedureId: number,
	isActive: boolean,
	context: RequestContext
): Promise<void> {
	await db.transaction(async (tx) => {
		const procedure = await repository.findProcedureById(tx, procedureId);
		if (!procedure) throw new NotFoundError();
		await repository.setProcedureActive(tx, procedureId, isActive, actor.userId);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PROCEDURE_UPDATED,
			entityType: AUDIT_ENTITY.PROCEDURE,
			entityId: String(procedureId),
			before: { isActive: procedure.isActive },
			after: { isActive }
		});
	});
}
