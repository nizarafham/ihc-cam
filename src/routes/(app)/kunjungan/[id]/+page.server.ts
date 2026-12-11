import { cancelDispensingSchema, dispenseSchema } from '#lib/features/dispensing/schema.ts';
import {
	cancelDispensing,
	dispense,
	listDispensableItems,
	listDispensings
} from '#lib/features/dispensing/service.server.ts';
import { saveAssessment } from '#lib/features/encounter/assessment.server.ts';
import { listIcd10Codes, saveSoap } from '#lib/features/encounter/examination.server.ts';
import { changeFitness, listFitnessChanges } from '#lib/features/encounter/fitness.server.ts';
import { addAddendum, addProgressNote } from '#lib/features/encounter/note.server.ts';
import {
	addendumSchema,
	assessmentSchema,
	finishSchema,
	fitnessSchema,
	moveSchema,
	progressNoteSchema,
	soapSchema,
	workAccidentSchema
} from '#lib/features/encounter/schema.ts';
import { getEncounter } from '#lib/features/encounter/service.server.ts';
import {
	finishEncounter,
	moveEncounter,
	setWorkAccident
} from '#lib/features/encounter/status.server.ts';
import { referralSchema, sickLeaveSchema, voidLetterSchema } from '#lib/features/letter/schema.ts';
import {
	issueReferral,
	issueSickLeave,
	listLetters,
	voidLetter
} from '#lib/features/letter/service.server.ts';
import { RECORD_VIEWER_ROLES } from '#lib/features/patient/constants.ts';
import { listMcuSummaries } from '#lib/features/patient/mcu-summary.server.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/errors.ts';
import { idParam } from '#lib/server/params.ts';
import type { Actions, PageServerLoad } from './$types';
import { visitForms } from './forms.server.ts';
import { buttonAction, formAction } from './visit-action.server.ts';

export const load: PageServerLoad = async ({ locals, params }) => {
	const actor = requireRole(locals, RECORD_VIEWER_ROLES);
	const encounterId = idParam(params.id);
	const detail = await withHttpErrors(() =>
		getEncounter(actor, encounterId, { requestId: locals.requestId })
	);
	const { encounter, permissions } = detail;
	const [dispensings, letters, fitnessChanges, icd10Codes, items] = await Promise.all([
		listDispensings(encounterId),
		listLetters(encounterId),
		listFitnessChanges(encounter.patientId),
		permissions.canExamine ? listIcd10Codes() : [],
		permissions.canCare ? listDispensableItems(encounter.clinicId) : []
	]);
	return {
		...detail,
		dispensings,
		letters,
		fitnessChanges,
		icd10Codes,
		items,
		forms: await visitForms(detail, dispensings),
		// Tidak ditunggu: halaman tampil dulu walau API medicalcitra lambat (FR-IHC-054).
		mcuSummaries: listMcuSummaries(actor, encounter)
	};
};

export const actions: Actions = {
	asesmen: formAction('asesmen', assessmentSchema, saveAssessment, 'Asesmen disimpan.'),
	soap: formAction('soap', soapSchema, saveSoap, 'SOAP disimpan.'),
	selesai: formAction('selesai', finishSchema, finishEncounter, 'Kunjungan selesai.'),
	catatan: formAction('catatan', progressNoteSchema, addProgressNote, 'Catatan ditambahkan.'),
	addendum: formAction('addendum', addendumSchema, addAddendum, 'Addendum ditambahkan.'),
	beriObat: formAction('obat', dispenseSchema, dispense, 'Obat dicatat dan stok klinik berkurang.'),
	kelayakan: formAction('kelayakan', fitnessSchema, changeFitness, 'Status disimpan.'),
	suratSakit: formAction('suratSakit', sickLeaveSchema, issueSickLeave, 'Surat dibuat.'),
	suratRujukan: formAction('suratRujukan', referralSchema, issueReferral, 'Surat dibuat.'),

	pindah: buttonAction(moveSchema, moveEncounter, 'Status kunjungan diubah.'),
	kecelakaanKerja: buttonAction(
		workAccidentSchema,
		(actor, encounterId, input, context) =>
			setWorkAccident(actor, encounterId, input.isWorkAccident, context),
		'Tanda kecelakaan kerja diubah.'
	),
	batalObat: buttonAction(cancelDispensingSchema, cancelDispensing, 'Pemberian obat dibatalkan.'),
	batalSurat: buttonAction(voidLetterSchema, voidLetter, 'Surat dibatalkan.')
};
