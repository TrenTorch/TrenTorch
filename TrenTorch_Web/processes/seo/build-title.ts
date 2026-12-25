import { withSiteName } from './with-site-name';

// Titles longer than this are cut off in search results.
export const TITLE_MAX = 65;

/**
 * The first `suffix` that keeps the whole <title> (with the site name) within TITLE_MAX, or the bare
 * page title when none does. Suffixes go from most to least descriptive, so a short title gets the
 * full "— Practice Problem" label and a long one is left alone instead of being stuffed.
 */
export function buildTitle(pageTitle: string, suffixes: readonly string[]): string {
	for (const suffix of suffixes) {
		const title = withSiteName(`${pageTitle}${suffix}`);
		if (title.length <= TITLE_MAX) return title;
	}
	return withSiteName(pageTitle);
}
