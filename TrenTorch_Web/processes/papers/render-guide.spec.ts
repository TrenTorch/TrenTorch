import type { PaperGuide } from './types';
import { describe, it, expect } from 'vitest';
import { renderGuide, escapeHtml, renderParagraph, renderTex, renderTerms } from './render-guide';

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

describe('renderGuide', () => {
	const guide: PaperGuide = {
		readMinutes: null,
		level: null,
		summary: 's',
		problem: 'p',
		idea: 'i',
		result: 'r',
		prerequisites: [],
		glossary,
		symbols: {},
		equations: {},
		sections: [
			{
				id: 'a',
				title: 'A',
				ref: null,
				depth: 1,
				simple: null,
				blocks: [{ type: 'p', text: 'x' }]
			},
			{
				id: 'b',
				title: 'B',
				ref: '§2',
				depth: 2,
				simple: 'In {{sgd}}',
				blocks: [
					{ type: 'list', ordered: false, items: ['keep $p$', '{{hid|units}}'] },
					{ type: 'table', caption: null, head: ['{{sgd}}'], rows: [['$q$ & <b>']] }
				]
			}
		]
	};

	it('renders terms and maths inside list items and table cells', () => {
		const [, section] = renderGuide(guide).sections;
		const [list, table] = section.blocks;
		expect(list.type === 'list' && list.items[0]).toContain('class="katex"');
		expect(list.type === 'list' && list.items[1]).toContain('data-g="hid"');
		expect(table.type === 'table' && table.head[0]).toContain('data-g="sgd"');
		const cell = table.type === 'table' ? table.rows[0][0] : '';
		expect(cell).toContain('class="katex"');
		expect(cell).not.toContain('<b>');
		expect(section.terms).toEqual(['sgd', 'hid']);
		expect(section.simple).toContain('data-g="sgd"');
	});

	it('numbers depth-2 sections under the preceding depth-1 section', () => {
		expect(renderGuide(guide).sections.map((s) => s.number)).toEqual(['1', '1.1']);
	});
});
