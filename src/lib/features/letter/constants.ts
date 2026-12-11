export const LETTER_TYPE = {
	SICK_LEAVE: 'SICK_LEAVE',
	REFERRAL: 'REFERRAL'
} as const;

export type LetterType = (typeof LETTER_TYPE)[keyof typeof LETTER_TYPE];

export const LETTER_TYPE_LABEL: Record<LetterType, string> = {
	SICK_LEAVE: 'Surat keterangan sakit',
	REFERRAL: 'Surat rujukan'
};

export const AUDIT_ACTION = {
	LETTER_ISSUED: 'LETTER_ISSUED',
	LETTER_VIEWED: 'LETTER_VIEWED',
	LETTER_VOIDED: 'LETTER_VOIDED'
} as const;

export const AUDIT_ENTITY = {
	LETTER: 'letter'
} as const;
