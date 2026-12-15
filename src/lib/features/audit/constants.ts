export const AUDIT_ACTION = {
	REPORT_DOWNLOADED: 'REPORT_DOWNLOADED',
	ACCESS_DENIED: 'ACCESS_DENIED'
} as const;

export const AUDIT_ENTITY = {
	REPORT: 'report',
	COMPANY: 'company',
	LOCATION: 'inventory_location'
} as const;
