import { describe, expect, it } from 'vitest';
import { extractPlainText, leadingSentences, summarizeMarkdown } from './extract-plain-text';

describe('extractPlainText', () => {
	it('strips markdown formatting down to one line of prose', () => {
		const md = '# Title\n\nThis is **bold**, *italic* and `code`.\n\n- item one\n- item two\n';
		expect(extractPlainText(md)).toBe('This is bold, italic and code. item one item two');
	});

	it('keeps link text and drops images and HTML', () => {
		expect(extractPlainText('See [the docs](https://x.dev/a) ![fig](a.png) <b>now</b>.')).toBe(
			'See the docs now.'
		);
	});

	it('removes fenced code blocks and turns "code:" lead-ins into sentences', () => {
		const md =
			'This code counts pairs:\n\n```python\ncount = 0\nfor i in range(n):\n    count += 1\n```\n\nImplement `count_pairs(n)`.';
		expect(extractPlainText(md)).toBe('This code counts pairs. Implement count_pairs(n).');
	});

	it('drops an unclosed fence and everything after it', () => {
		expect(extractPlainText('Intro text.\n\n```python\nx = 1')).toBe('Intro text.');
	});

	it('drops display math and tables, and reads inline math', () => {
		const md =
			'Apply $\\max(0, x)$ and $\\frac{a}{b}$ with $\\text{ReLU}$.\n\n$$\ny = \\sum_i x_i\n$$\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
		expect(extractPlainText(md)).toBe('Apply max(0, x) and a/b with ReLU.');
	});

	it('does not treat dollar amounts without a closing sign as math', () => {
		expect(extractPlainText('It costs $5 today.')).toBe('It costs $5 today.');
	});

	it('drops headings and HTML comments', () => {
		expect(extractPlainText('## Examples\n\n<!-- hidden -->\nReal text here.')).toBe(
			'Real text here.'
		);
	});
});

describe('leadingSentences', () => {
	it('returns whole sentences that fit', () => {
		const text = 'First sentence here. Second one follows. Third is long enough to not fit.';
		expect(leadingSentences(text, 45)).toBe('First sentence here. Second one follows.');
		expect(leadingSentences(text, 25)).toBe('First sentence here.');
	});

	it('is empty when not even the first sentence fits', () => {
		expect(leadingSentences('A rather long opening sentence indeed.', 10)).toBe('');
	});

	it('does not split on "et al." or decimals', () => {
		expect(leadingSentences('Goyal et al. showed 0.5 works well. Then more.', 60)).toBe(
			'Goyal et al. showed 0.5 works well. Then more.'
		);
	});

	it('does not append a one-word label left behind by a dropped table', () => {
		expect(
			leadingSentences('Implement solve(x) for the input. Returns. Next sentence is here.', 70)
		).toBe('Implement solve(x) for the input.');
	});
});

describe('summarizeMarkdown', () => {
	it('cuts at a word boundary with an ellipsis when no sentence fits', () => {
		const out = summarizeMarkdown('word '.repeat(60), 40);
		expect(out.length).toBeLessThanOrEqual(40);
		expect(out.endsWith('…')).toBe(true);
		expect(out).not.toMatch(/wor…$/);
	});
});
