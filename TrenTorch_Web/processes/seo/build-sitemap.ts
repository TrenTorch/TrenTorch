import { absoluteUrl } from './absolute-url';
import { escapeXml } from './escape-xml';

/** A page with the optional sitemap hints. Only pass `lastmod` when a real modification date is known. */
export interface SitemapEntry {
	path: string;
	lastmod?: string;
	changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
	priority?: number;
}

function toUrl(entry: SitemapEntry): string {
	const parts = [`<loc>${escapeXml(absoluteUrl(entry.path))}</loc>`];
	if (entry.lastmod) parts.push(`<lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
	if (entry.changefreq) parts.push(`<changefreq>${entry.changefreq}</changefreq>`);
	if (entry.priority !== undefined) parts.push(`<priority>${entry.priority.toFixed(1)}</priority>`);
	return `\t<url>${parts.join('')}</url>`;
}

/** The sitemap document for these site paths: one <url> each, absolute, escaped and without duplicates. */
export function buildSitemap(entries: readonly (string | SitemapEntry)[]): string {
	const byUrl = new Map<string, SitemapEntry>();
	for (const entry of entries) {
		const normalized = typeof entry === 'string' ? { path: entry } : entry;
		const key = absoluteUrl(normalized.path);
		if (!byUrl.has(key)) byUrl.set(key, normalized);
	}
	const urls = [...byUrl.values()].map(toUrl);
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
