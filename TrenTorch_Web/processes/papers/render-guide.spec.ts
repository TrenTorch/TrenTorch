import { describe, it, expect } from 'vitest';
import { escapeHtml, renderParagraph, renderTex, renderTerms } from './render-guide';

const glossary = {
	sgd: { term: 'SGD', abbr: 'Stochastic Gradient Descent', definition: 'd', why: null },
	hid: { term: 'Hidden unit', abbr: null, definition: 'd', why: null }
};

describe('renderTerms', () => {
	it('turns a marker into a focusable term span, using the label when given', () => {
		expect(renderTerms('Use {{hid|units}} now', glossary)).toBe(
			'Use <span class="g" tabindex="0" data-g="hid">units</span> now'
		);
	});

	it('falls back to the glossary term when there is no label', () => {
		expect(renderTerms('{{sgd}}', glossary)).toContain('>SGD</span>');
	});

	it('escapes author text, including inside labels', () => {
		const html = renderTerms('<script>alert(1)</script> {{hid|<b>x</b>}}', glossary);
		expect(html).not.toContain('<script>');
		expect(html).not.toContain('<b>');
		expect(html).toContain('&lt;script&gt;');
	});
});

describe('renderParagraph', () => {
	it('renders $...$ with KaTeX and leaves the rest as escaped text', () => {
		const html = renderParagraph('keep with probability $p$ & more', glossary);
		expect(html).toContain('class="katex"');
		expect(html).toContain('&amp; more');
	});

	it('does not treat markup inside maths as HTML', () => {
		const html = renderParagraph('$<img src=x onerror=alert(1)>$', glossary);
		expect(html).not.toContain('<img');
	});
});

describe('renderTex', () => {
	it('keeps \\htmlClass{s-id} so symbols can be hovered', () => {
		expect(renderTex('\\htmlClass{s-p}{p}', false)).toContain('s-p');
	});

	it('refuses other classes and other trusted commands', () => {
		expect(renderTex('\\htmlClass{evil}{p}', false)).not.toContain('class="evil');
		expect(renderTex('\\href{javascript:alert(1)}{x}', false)).not.toContain('<a ');
	});

	it('never throws on bad input', () => {
		expect(() => renderTex('\\frac{', true)).not.toThrow();
	});
});

describe('escapeHtml', () => {
	it('escapes the five special characters', () => {
		expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
			'&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'
		);
	});
});
