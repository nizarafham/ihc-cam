export function lastPage(total: number, pageSize: number): number {
	return Math.max(1, Math.ceil(total / pageSize));
}

// Nomor halaman untuk pagination, misalnya 1 2 3 … 9. null berarti ada nomor yang dilewati.
export function pageNumbers(current: number, last: number): (number | null)[] {
	const start = Math.max(1, Math.min(current - 1, last - 2));
	const end = Math.min(last, Math.max(current + 1, 3));
	const shown = [1, ...Array.from({ length: end - start + 1 }, (_, index) => start + index), last];
	const pages = [...new Set(shown)].sort((a, b) => a - b);
	return pages.flatMap((page, index) => {
		const gap = page - (pages[index - 1] ?? page);
		if (gap === 2) return [page - 1, page];
		return gap > 2 ? [null, page] : [page];
	});
}
