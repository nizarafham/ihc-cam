import { fail } from '@sveltejs/kit';
import { message, superValidate, withFiles } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import {
	CATALOG_MANAGER_ROLES,
	ITEM_DETAIL_LIST,
	type ItemType
} from '#lib/features/catalog/constants.ts';
import { setItemPhoto } from '#lib/features/catalog/photo.server.ts';
import { listItemPricePage, setItemPrice } from '#lib/features/catalog/price.server.ts';
import {
	companyPriceSchema,
	itemPhotoSchema,
	itemSchema,
	itemStatusSchema,
	itemUnitIdSchema,
	itemUnitSchema
} from '#lib/features/catalog/schema.ts';
import {
	addItemUnit,
	deactivateItemUnit,
	getItem,
	listUnits,
	setItemActive,
	updateItem
} from '#lib/features/catalog/service.server.ts';
import { stockMinimumSchema } from '#lib/features/inventory/schema.ts';
import { listItemMinimumPage, setStockMinimum } from '#lib/features/inventory/service.server.ts';
import { readListQuery, readSearch } from '#lib/list-query.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';
import { redirectPastLastPage } from '#lib/server/list-page.ts';
import { idParam } from '#lib/server/params.ts';
import type { Actions, PageServerLoad } from './$types';

// Dua daftar di satu halaman, jadi parameter URL tiap daftar diberi awalan.
function listQueryOf(url: URL, prefix: string) {
	return {
		search: readSearch(url.searchParams, prefix),
		...readListQuery(url.searchParams, prefix)
	};
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
	const itemId = idParam(params.id);
	const minimumQuery = listQueryOf(url, ITEM_DETAIL_LIST.MINIMUM);
	const priceQuery = listQueryOf(url, ITEM_DETAIL_LIST.PRICE);
	const [detail, units, minimums, prices] = await Promise.all([
		withHttpErrors(() => getItem(itemId)),
		listUnits({ activeOnly: true }),
		listItemMinimumPage(actor, itemId, minimumQuery),
		listItemPricePage(actor, itemId, priceQuery)
	]);
	redirectPastLastPage(url, minimums.total, minimumQuery.paging, ITEM_DETAIL_LIST.MINIMUM);
	redirectPastLastPage(url, prices.total, priceQuery.paging, ITEM_DETAIL_LIST.PRICE);
	const { item } = detail;
	const [itemForm, unitForm, photoForm] = await Promise.all([
		superValidate(
			{
				itemType: item.itemType as ItemType,
				code: item.code,
				name: item.name,
				genericName: item.genericName ?? '',
				dosageForm: item.dosageForm ?? '',
				strength: item.strength ?? '',
				category: item.category ?? '',
				baseUnitId: item.baseUnitId,
				requiresBatch: item.requiresBatch
			},
			zod4(itemSchema),
			{ id: 'item' }
		),
		superValidate(zod4(itemUnitSchema), { id: 'item-unit' }),
		superValidate(zod4(itemPhotoSchema), { id: 'item-photo' })
	]);
	return {
		...detail,
		units,
		minimums: { ...minimums, paging: minimumQuery.paging },
		prices: { ...prices, paging: priceQuery.paging },
		itemForm,
		unitForm,
		photoForm
	};
};

export const actions: Actions = {
	simpan: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const form = await superValidate(request, zod4(itemSchema), { id: 'item' });
		if (!form.valid) return fail(400, { form });

		try {
			await updateItem(actor, itemId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Data item disimpan.');
	},

	foto: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const form = await superValidate(request, zod4(itemPhotoSchema), { id: 'item-photo' });
		if (!form.valid) return fail(400, withFiles({ form }));

		try {
			await setItemPhoto(actor, itemId, form.data.photo, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Foto disimpan.');
	},

	ubahStatus: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const input = itemStatusSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data status tidak valid.' });

		try {
			await setItemActive(actor, itemId, input.data.isActive, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: input.data.isActive ? 'Item diaktifkan.' : 'Item dinonaktifkan.' };
	},

	tambahSatuan: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const form = await superValidate(request, zod4(itemUnitSchema), { id: 'item-unit' });
		if (!form.valid) return fail(400, { form });

		try {
			await addItemUnit(actor, itemId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Satuan konversi ditambahkan.');
	},

	nonaktifkanSatuan: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const input = itemUnitIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Data satuan tidak valid.' });

		try {
			await deactivateItemUnit(actor, itemId, input.data.itemUnitId, {
				requestId: locals.requestId
			});
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Satuan konversi dinonaktifkan.' };
	},

	stokMinimum: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const input = stockMinimumSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success)
			return fail(400, { notice: 'Stok minimum harus bilangan bulat 0 atau lebih.' });

		try {
			await setStockMinimum(actor, itemId, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Stok minimum disimpan.' };
	},

	harga: async ({ request, locals, params }) => {
		const actor = requireRole(locals, CATALOG_MANAGER_ROLES);
		const itemId = idParam(params.id);
		const input = companyPriceSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!input.success) return fail(400, { notice: 'Harga harus angka 0 atau lebih.' });

		try {
			await setItemPrice(actor, itemId, input.data, { requestId: locals.requestId });
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: 'Harga disimpan.' };
	}
};
