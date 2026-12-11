import type { ReferralInput } from './schema.ts';

type Source = {
	soap: { subjective: string; objective: string } | undefined;
	dispensings: {
		itemName: string;
		qty: number;
		unitName: string;
		instructions: string | null;
		cancelledAt: Date | null;
	}[];
};

// Isian awal surat rujukan dari rekam medis, supaya dokter tidak mengetik ulang.
export function referralDraft({ soap, dispensings }: Source): ReferralInput {
	const treatment = dispensings
		.filter((row) => !row.cancelledAt)
		.map((row) => {
			const given = `${row.itemName} ${row.qty} ${row.unitName}`;
			return row.instructions ? `${given} (${row.instructions})` : given;
		})
		.join('\n');
	return {
		referredTo: '',
		reason: '',
		history: soap?.subjective ?? '',
		findings: soap?.objective ?? '',
		treatment,
		doctorName: ''
	};
}
