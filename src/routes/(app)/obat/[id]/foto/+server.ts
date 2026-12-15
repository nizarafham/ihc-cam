import { CATALOG_MANAGER_ROLES } from '#lib/features/catalog/constants.ts';
import { getItemPhoto } from '#lib/features/catalog/photo.server.ts';
import { STOCK_VIEWER_ROLES } from '#lib/features/inventory/constants.ts';
import { requireRole } from '#lib/server/authz.ts';
import { withHttpErrors } from '#lib/server/http-errors.ts';
import { idParam } from '#lib/server/params.ts';
import type { RequestHandler } from './$types';

// Isi foto obat/BHP (D-78). Halaman selalu menyertakan ?v= yang berganti saat foto diganti,
// jadi browser boleh menyimpannya lama tanpa menampilkan foto basi.
// Foto juga tampil di daftar Stok, jadi role yang melihat stok ikut boleh membukanya.
const PHOTO_VIEWER_ROLES = [...CATALOG_MANAGER_ROLES, ...STOCK_VIEWER_ROLES];

export const GET: RequestHandler = async ({ locals, params }) => {
	requireRole(locals, PHOTO_VIEWER_ROLES);
	const photo = await withHttpErrors(() => getItemPhoto(idParam(params.id)));
	return new Response(new Uint8Array(photo.content), {
		headers: {
			'Content-Type': photo.contentType,
			'Content-Length': String(photo.content.length),
			'Cache-Control': 'private, max-age=31536000, immutable',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
