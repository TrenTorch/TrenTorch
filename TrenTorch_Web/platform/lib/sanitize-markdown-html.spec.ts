import { describe, expect, it } from 'vitest';
import { sanitizeMarkdownHtml } from './sanitize-markdown-html';

describe('sanitizeMarkdownHtml', () => {
	it('opens links to other sites in a new tab without leaking the opener', () => {
		const html = sanitizeMarkdownHtml('<a href="https://arxiv.org/abs/2309.06180">paper</a>');
		expect(html).toContain('target="_blank"');
		expect(html).toContain('rel="noopener noreferrer"');
		expect(html).toContain('href="https://arxiv.org/abs/2309.06180"');
	});

	it('leaves links inside the site alone', () => {
		const html = sanitizeMarkdownHtml(
			'<a href="/modules/gpu/theory/llm-inference-on-the-gpu">chapter</a>'
		);
		expect(html).toBe('<a href="/modules/gpu/theory/llm-inference-on-the-gpu">chapter</a>');
	});

	it('still strips scripts and event handlers', () => {
		const html = sanitizeMarkdownHtml('<p onclick="x()">hi</p><script>alert(1)</script>');
		expect(html).toBe('<p>hi</p>');
	});

	it('does not keep the hook for later calls', () => {
		sanitizeMarkdownHtml('<a href="https://example.org">x</a>');
		expect(sanitizeMarkdownHtml('<a href="https://example.org">x</a>')).toContain('_blank');
		const after = sanitizeMarkdownHtml('<a href="/local">x</a>');
		expect(after).not.toContain('_blank');
	});
});
