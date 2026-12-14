import { defineParams } from '@sveltejs/kit/params';
import { REPORT } from '#lib/report.ts';

const REPORT_NAMES = Object.values(REPORT);

// Pencocok parameter URL. Nama laporan di /laporan/<nama>; nama lain dijawab 404 oleh router.
export const params = defineParams({
	report: (param) => REPORT_NAMES.find((name) => name === param)
});
