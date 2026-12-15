import { ALLERGY_STATUS, ALLERGY_STATUS_LABEL, type AllergyStatus } from './constants.ts';

export type Allergy = { allergyStatus: string; allergies: string | null };

// Asesmen lama menulis alergi sebagai teks bebas tanpa status, jadi teksnya didahulukan.
export function allergyText({ allergyStatus, allergies }: Allergy): string {
	return allergies ?? ALLERGY_STATUS_LABEL[allergyStatus as AllergyStatus];
}

// null jika tidak ada yang perlu diperingatkan sebelum memberi obat.
export function allergyWarning({ allergyStatus, allergies }: Allergy): string | null {
	if (allergyStatus === ALLERGY_STATUS.KNOWN) return `Pasien alergi: ${allergies}.`;
	if (allergyStatus === ALLERGY_STATUS.UNKNOWN) return 'Alergi pasien belum ditanyakan.';
	return null;
}
