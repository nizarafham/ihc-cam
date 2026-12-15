// Harga jual Farmasi CAM ke klinik tiap perusahaan, per satuan dasar item (D-72).
// Klinik hanya melihat harga perusahaannya sendiri, lewat kiriman stok yang ditujukan ke kliniknya.
import { listCompanyOptionPage, listCompanyOptions } from '#lib/features/account/service.server.ts';
import type { Paging } from '#lib/list-query.ts';
import { centsToDecimal, toCents } from '#lib/money.ts';
import { auditActor, recordAudit, type RequestContext } from '#lib/server/audit.ts';
import { requireScope, type Actor } from '#lib/server/authz.ts';
import type { DbOrTx } from '#lib/server/db/create-db.ts';
import { db } from '#lib/server/db/index.ts';
import { NotFoundError } from '#lib/server/errors.ts';
import { AUDIT_ACTION, AUDIT_ENTITY } from './constants.ts';
import * as repository from './repository.server.ts';
import type { CompanyPriceInput } from './schema.ts';

// Harga yang berlaku untuk satu perusahaan. Item yang harganya belum diatur tidak ada di Map.
export async function findCompanyPrices(
	dbOrTx: DbOrTx,
	companyId: string,
	itemIds: number[]
): Promise<Map<number, string>> {
	const rows = await repository.listCurrentPrices(dbOrTx, {
		companyIds: [companyId],
		itemIds: [...new Set(itemIds)]
	});
	return new Map(rows.map((row) => [row.itemId, row.unitPrice]));
}

// Satu baris per klinik aktif dalam scope, termasuk yang harganya belum diatur.
export async function listItemPricePage(
	actor: Actor,
	itemId: number,
	query: { search: string; paging: Paging }
) {
	const { companies, total } = await listCompanyOptionPage(actor, query);
	const prices = await repository.listCurrentPrices(db, {
		itemIds: [itemId],
		companyIds: companies.map((company) => company.companyId)
	});
	const byCompany = new Map(prices.map((price) => [price.companyId, price]));
	const rows = companies.map((company) => {
		const price = byCompany.get(company.companyId);
		return {
			companyId: company.companyId,
			companyName: company.companyName,
			unitPriceCents: price ? toCents(price.unitPrice) : null,
			changedAt: price?.createdAt ?? null,
			changedByName: price?.createdByName ?? null
		};
	});
	return { prices: rows, total };
}

// Harga lama tidak ditimpa; kiriman dan pemberian obat yang sudah tercatat memakai snapshot-nya.
export async function setItemPrice(
	actor: Actor,
	itemId: number,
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
		const [item, before] = await Promise.all([
			repository.findItemById(tx, itemId),
			findCompanyPrices(tx, input.companyId, [itemId])
		]);
		if (!item) throw new NotFoundError();
		const beforePrice = before.get(itemId) ?? null;
		if (beforePrice === unitPrice) return;
		await repository.insertPrices(tx, [
			{ companyId: input.companyId, itemId, unitPrice, createdBy: actor.userId }
		]);
		await recordAudit(tx, {
			...auditActor(actor, context),
			action: AUDIT_ACTION.ITEM_PRICE_SET,
			entityType: AUDIT_ENTITY.ITEM,
			entityId: String(itemId),
			companyId: input.companyId,
			before: beforePrice === null ? null : { unitPrice: beforePrice },
			after: { unitPrice }
		});
	});
}
