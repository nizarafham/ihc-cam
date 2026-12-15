import { fail, type RequestEvent } from '@sveltejs/kit';
import { message, superValidate } from 'sveltekit-superforms';
import { zod4, type ZodValidationSchema } from 'sveltekit-superforms/adapters';
import type { z } from 'zod';
import { findEncounterId } from '#lib/features/encounter/service.server.ts';
import { CLINICAL_ROLES } from '#lib/features/patient/constants.ts';
import type { RequestContext } from '#lib/server/audit.ts';
import { requireRole, type Actor } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { formFailure, noticeFailure } from '#lib/server/form-failure.ts';

type Event = RequestEvent<{ nomor: string }>;

// Susunan argumen yang sama dengan service kunjungan, obat, dan surat.
type Save<Input> = (
	actor: Actor,
	encounterId: number,
	input: Input,
	context: RequestContext
) => Promise<unknown>;

async function subjectOf({ locals, params }: Event) {
	const actor = requireRole(locals, CLINICAL_ROLES);
	return {
		actor,
		encounterId: await withHttpErrors(() => findEncounterId(params.nomor)),
		context: { requestId: locals.requestId }
	};
}

// Aksi dengan form superforms: kesalahan tampil di form.
export function formAction<Schema extends ZodValidationSchema>(
	id: string,
	schema: Schema,
	save: Save<z.infer<Schema>>,
	doneText: string
) {
	return async (event: Event) => {
		const { actor, encounterId, context } = await subjectOf(event);
		const form = await superValidate(event.request, zod4(schema), { id });
		if (!form.valid) return fail(400, { form });
		try {
			await save(actor, encounterId, form.data as z.infer<Schema>, context);
		} catch (cause) {
			return formFailure(form, cause);
		}
		return message(form, doneText);
	};
}

// Aksi tombol atau dialog alasan: kesalahan tampil sebagai pemberitahuan.
export function buttonAction<Schema extends z.ZodType>(
	schema: Schema,
	save: Save<z.infer<Schema>>,
	doneText: string
) {
	return async (event: Event) => {
		const { actor, encounterId, context } = await subjectOf(event);
		const input = schema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!input.success) {
			return fail(400, { notice: input.error.issues[0]?.message ?? 'Data tidak valid.' });
		}
		try {
			await save(actor, encounterId, input.data, context);
		} catch (cause) {
			return noticeFailure(cause);
		}
		return { notice: doneText };
	};
}
