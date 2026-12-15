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

const CODE_PREFIX = 'TND';
// Tiga digit seperti kode seed TND-001; id yang lebih panjang tidak dipotong.
const CODE_DIGITS = 3;
// Nama index unik kolom name hasil drizzle-kit.
const NAME_KEY = 'procedures_name_unique';

// Nama unik di DB. Kode dibuat dari id, jadi bentrok kode hanya terjadi jika kode itu sudah
// diketik manual sebelumnya; menyimpan ulang memberi id dan kode baru.
function rethrowDuplicate(cause: unknown): never {
	if (isDuplicateKeyError(cause, NAME_KEY)) {
		throw new ConflictError('Nama tindakan sudah ada.', { cause });
	}
	if (isDuplicateKeyError(cause)) {
		throw new ConflictError('Kode tindakan bentrok. Simpan sekali lagi.', { cause });
	}
	throw cause;
}

function procedureCode(procedureId: number) {
	return `${CODE_PREFIX}-${String(procedureId).padStart(CODE_DIGITS, '0')}`;
}

export async function createProcedure(
	actor: Actor,
	input: ProcedureInput,
	context: RequestContext
): Promise<{ code: string }> {
	try {
		return await db.transaction(async (tx) => {
			// Kode diambil dari id, jadi baris ditulis dulu dengan kode sementara yang unik.
			const temporaryCode = crypto.randomUUID().replaceAll('-', '');
			const procedureId = await repository.insertProcedure(
				tx,
				{ code: temporaryCode, name: input.name },
				actor.userId
			);
			const code = procedureCode(procedureId);
			await repository.setProcedureCode(tx, procedureId, code);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PROCEDURE_CREATED,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(procedureId),
				after: { code, name: input.name }
			});
			return { code };
		});
	} catch (cause) {
		rethrowDuplicate(cause);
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
			await repository.updateProcedureName(tx, procedureId, input.name, actor.userId);
			await recordAudit(tx, {
				...auditActor(actor, context),
				action: AUDIT_ACTION.PROCEDURE_UPDATED,
				entityType: AUDIT_ENTITY.PROCEDURE,
				entityId: String(procedureId),
				before: { name: before.name },
				after: input
			});
		});
	} catch (cause) {
		rethrowDuplicate(cause);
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
