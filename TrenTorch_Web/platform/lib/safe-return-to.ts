const SITE_ORIGIN = 'https://trentorch.com';

/** Accept only a same-site path so an IDE return link cannot become an open redirect. */
export function safeReturnTo(value: string | null | undefined): string | null {
	if (!value?.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;

	try {
		const target = new URL(value, SITE_ORIGIN);
		if (target.origin !== SITE_ORIGIN) return null;
		return `${target.pathname}${target.search}${target.hash}`;
	} catch {
		return null;
	}
}

/** Human label for a back arrow that returns to `returnTo`. */
export function returnToLabel(returnTo: string): string {
	const path = returnTo.split(/[?#]/)[0];
	if (path.startsWith('/modules/gpu')) return 'Back to GPU curriculum';
	if (path.startsWith('/modules/software')) return 'Back to DSA Sheet';
	if (path.startsWith('/modules/inference')) return 'Back to Inference';
	if (path.startsWith('/modules/aisys/')) return 'Back to subject';
	if (path.startsWith('/modules')) return 'Back to Curriculum';
	if (path.startsWith('/problemset')) return 'Back to Problemset';
	if (path.startsWith('/potd')) return 'Back to Problem of the Day';
	return 'Back';
}

/** Build an IDE link that remembers the exact page + anchor it was opened from. */
export function withReturnTo(href: string, returnTo: string): string {
	return `${href}${href.includes('?') ? '&' : '?'}returnTo=${encodeURIComponent(returnTo)}`;
}
