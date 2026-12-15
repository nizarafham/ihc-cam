// Harga tindakan per perusahaan (D-73). Admin IHC hanya melihat dan mengatur harga
// perusahaan dalam scope-nya, jadi harga perusahaan lain tidak terlihat.
import { listCompanyOptions } from '#lib/features/account/service.server.ts';
import type { CompanyPriceInput } from '#lib/features/catalog/schema.ts';
import { centsToDecimal, toCents } from '#lib/money.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { requireScope, type Actor } from '#lib/server/authz.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';

// Harga berlaku satu tindakan untuk satu perusahaan; null jika belum diatur.
export async function findProcedurePrice(
	dbOrTx: DbOrTx,
	companyId: string,
	procedureId: number
): Promise<string | null> {
	const [row] = await repository.listCurrentPrices(dbOrTx, {
		companyIds: [companyId],
		procedureIds: [procedureId]
	});
	return row?.unitPrice ?? null;
}

// Satu baris per klinik aktif dalam scope, termasuk yang harganya belum diatur.
export async function listProcedurePrices(actor: Actor, procedureId: number) {
	const companies = await listCompanyOptions(actor);
	const prices = await repository.listCurrentPrices(db, {
		procedureIds: [procedureId],
		companyIds: companies.map((company) => company.companyId)
	});
	const byCompany = new Map(prices.map((price) => [price.companyId, price]));
	return companies.map((company) => {
		const price = byCompany.get(company.companyId);
		return {
			companyId: company.companyId,
			companyName: company.companyName,
			unitPriceCents: price ? toCents(price.unitPrice) : null,
			changedAt: price?.createdAt ?? null,
			changedByName: price?.createdByName ?? null
		};
	});
}

// Harga lama tidak ditimpa; tindakan yang sudah tercatat memakai snapshot-nya.
export async function setProcedurePrice(
	actor: Actor,
	procedureId: number,
	input: CompanyPriceInput,
	context: RequestContext
): Promise<void> {
	requireScope(actor, input.companyId);
	const companies = await listCompanyOptions(actor);
	if (!companies.some((company) => company.companyId === input.companyId)) {
		throw new NotFoundError();
	}
	const unitPrice = centsToDecimal(toCents(input.unitPrice));
	await db.transaction(async (tx) => {
		const [procedure, before] = await Promise.all([
			repository.findProcedureById(tx, procedureId),
			findProcedurePrice(tx, input.companyId, procedureId)
		]);
		if (!procedure) throw new NotFoundError();
		if (before === unitPrice) return;
		await repository.insertPrices(tx, [
			{ companyId: input.companyId, procedureId, unitPrice, createdBy: actor.userId }
		]);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.PROCEDURE_PRICE_SET,
			entityType: AUDIT_ENTITY.PROCEDURE,
			entityId: String(procedureId),
			companyId: input.companyId,
			before: before === null ? null : { unitPrice: before },
			after: { unitPrice }
		});
	});
}
