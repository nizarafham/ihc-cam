import { expect, it } from 'vitest';
import { referralDraft } from './referral-draft.ts';

it('isian awal rujukan memakai SOAP dan obat yang tidak dibatalkan', () => {
	const row = { itemName: 'Paracetamol', qty: 10, unitName: 'tablet', instructions: '3x1' };
	const draft = referralDraft({
		soap: { subjective: 'Demam', objective: 'Suhu 39' },
		dispensings: [
			{ ...row, cancelledAt: null },
			{ ...row, itemName: 'Kasa', instructions: null, cancelledAt: null },
			{ ...row, itemName: 'Salah input', cancelledAt: new Date() }
		]
	});

	expect(draft).toMatchObject({
		history: 'Demam',
		findings: 'Suhu 39',
		treatment: 'Paracetamol 10 tablet (3x1)\nKasa 10 tablet'
	});
});
