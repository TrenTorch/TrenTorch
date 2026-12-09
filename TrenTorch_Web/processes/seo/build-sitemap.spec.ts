import { describe, expect, it } from 'vitest';
import { buildSitemap } from './build-sitemap';

describe('buildSitemap', () => {
	it('lists each path once as an absolute URL', () => {
		const xml = buildSitemap(['/', '/modules', '/modules']);
		expect(xml.match(/<loc>/g)).toHaveLength(2);
		expect(xml).toContain('<loc>https://trentorch.com/</loc>');
		expect(xml).toContain('<loc>https://trentorch.com/modules</loc>');
	});

	it('escapes characters that would break the XML', () => {
		expect(buildSitemap(['/a?x=1&y=2'])).toContain('/a?x=1&amp;y=2');
	});

	it('is a urlset in the sitemap namespace', () => {
		const xml = buildSitemap(['/']);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
	});
});
