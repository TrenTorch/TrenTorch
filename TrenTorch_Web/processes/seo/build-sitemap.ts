import { absoluteUrl } from './absolute-url';
import { escapeXml } from './escape-xml';

/** The sitemap document for these site paths: one <url> each, absolute, escaped and without duplicates. */
export function buildSitemap(paths: readonly string[]): string {
	const unique = [...new Set(paths)];
	const urls = unique.map((path) => `\t<url><loc>${escapeXml(absoluteUrl(path))}</loc></url>`);
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
