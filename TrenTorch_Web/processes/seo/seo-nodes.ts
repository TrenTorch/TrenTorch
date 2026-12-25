import { GITHUB_URL, SITE_NAME, SITE_URL } from './site';

/** TrenTorch as the provider/publisher of a resource. */
export function organizationNode() {
	return { '@type': 'Organization', name: SITE_NAME, url: SITE_URL, sameAs: GITHUB_URL };
}

/** Tags used only to route content inside the repo, not words a reader or search engine cares about. */
const INTERNAL_TAGS = new Set(['problemset', 'dsa-sheet', 'research-papers', 'potd', 'db']);

/** Keywords with empties and case-insensitive duplicates removed, capped at `max`. Text is kept as written. */
export function dedupeKeywords(values: readonly (string | undefined)[], max = 12): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const value of values) {
		const word = value?.trim().replace(/\s+/g, ' ') ?? '';
		const key = word.toLowerCase();
		if (!word || seen.has(key)) continue;
		seen.add(key);
		out.push(word);
		if (out.length === max) break;
	}
	return out;
}

/** Readable keywords from curriculum tags: kebab-case becomes words and internal routing tags go. */
export function cleanKeywords(values: readonly (string | undefined)[], max = 12): string[] {
	return dedupeKeywords(
		values.map((value) => {
			const trimmed = value?.trim() ?? '';
			return INTERNAL_TAGS.has(trimmed) ? '' : trimmed.replace(/[-_]+/g, ' ');
		}),
		max
	);
}
