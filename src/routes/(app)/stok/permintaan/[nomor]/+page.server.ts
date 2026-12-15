import { fail } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4 } from 'sveltekit-superforms/adapters';
import {
	REQUEST_VIEWER_ROLES,
	REQUESTER_ROLES,
	REVIEW_DECISION,
	REVIEWER_ROLES
} from '#lib/features/stock-request/constants.ts';
import { receiveSchema, reviewSchema, shipSchema } from '#lib/features/stock-request/schema.ts';
import {
	findRequestId,
	getRequest,
	getShipmentPlan,
	receiveRequest,
	reviewRequest,
	shipRequest
} from '#lib/features/stock-request/service.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure } from '#lib/server/form-failure.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	const detail = await withHttpErrors(async () =>
		getRequest(actor, await findRequestId(params.nomor))
	);
	const { items, permissions } = detail;

	const reviewForm = permissions.canReview
		? await superValidate(
				{
					decision: REVIEW_DECISION.APPROVE,
					reason: '',
					items: items.map((item) => ({
						requestItemId: item.id,
						qtyApprovedBase: item.qtyRequestedBase
					}))
				},
				zod4(reviewSchema),
				{ id: 'review', errors: false }
			)
		: null;

	const plans = permissions.canShip ? await getShipmentPlan(items) : [];
	// Satu baris form per batch gudang yang belum kedaluwarsa, diisi usulan FEFO.
	const shipForm = permissions.canShip
		? await superValidate(
				{
					reason: '',
					lines: plans.flatMap((plan) =>
						plan.batches
							.filter((batch) => !batch.isExpired)
							.map((batch) => ({
								requestItemId: plan.requestItemId,
								batchId: batch.batchId,
								qty: plan.proposal.find((line) => line.batchId === batch.batchId)?.qty ?? 0
							}))
					)
				},
				zod4(shipSchema),
				{ id: 'ship', errors: false }
			)
		: null;

	const receiveForm = permissions.canReceive
		? await superValidate(
				{
					lines: items.flatMap((item) =>
						item.shipments.map((shipment) => ({
							shipmentId: shipment.id,
							qtyReceivedBase: shipment.qtyShippedBase
						}))
					)
				},
				zod4(receiveSchema),
				{ id: 'receive', errors: false }
			)
		: null;

	return {
		...detail,
		plans,
		reviewForm,
		shipForm,
		receiveForm
	};
};

export const actions: Actions = {
	tinjau: async ({ request, locals, params }) => {
		const actor = requireRole(locals, REVIEWER_ROLES);
		const requestId = await withHttpErrors(() => findRequestId(params.nomor));
		const form = await superValidate(request, zod4(reviewSchema), { id: 'review' });
		if (!form.valid) return fail(400, { form });

		try {
			await reviewRequest(actor, requestId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Tinjauan disimpan.');
	},

	kirim: async ({ request, locals, params }) => {
		const actor = requireRole(locals, REVIEWER_ROLES);
		const requestId = await withHttpErrors(() => findRequestId(params.nomor));
		const form = await superValidate(request, zod4(shipSchema), { id: 'ship' });
		if (!form.valid) return fail(400, { form });

		try {
			await shipRequest(actor, requestId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Barang dikirim.');
	},

	terima: async ({ request, locals, params }) => {
		const actor = requireRole(locals, REQUESTER_ROLES);
		const requestId = await withHttpErrors(() => findRequestId(params.nomor));
		const form = await superValidate(request, zod4(receiveSchema), { id: 'receive' });
		if (!form.valid) return fail(400, { form });

		try {
			await receiveRequest(actor, requestId, form.data, { requestId: locals.requestId });
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, 'Penerimaan dikonfirmasi.');
	}
};
