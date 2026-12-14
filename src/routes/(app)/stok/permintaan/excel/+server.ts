import { REQUEST_VIEWER_ROLES } from '#lib/features/stock-request/constants.ts';
import { exportRequestList, XLSX_TYPE } from '#lib/features/stock-request/export.server.ts';
import { readRequestListQuery } from '#lib/features/stock-request/schema.ts';
import { requireRole } from '#lib/server/authz.ts';
import type { RequestHandler } from './$types';

// File Excel dari baris yang sedang tampil di /stok/permintaan (D-81).
export const GET: RequestHandler = async ({ locals, url }) => {
	const actor = requireRole(locals, REQUEST_VIEWER_ROLES);
	const { content, fileName } = await exportRequestList(
		actor,
		readRequestListQuery(url.searchParams)
	);
	return new Response(new Uint8Array(content), {
		headers: {
			'content-type': XLSX_TYPE,
			'content-disposition': `attachment; filename="${fileName}"`
		}
	});
};
