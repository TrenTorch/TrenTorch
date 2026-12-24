import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { headingSlug, listTheorySteps, readSources, renderTheory } from './read-theory';

describe('headingSlug', () => {
	it('drops chapter and section numbers', () => {
		expect(headingSlug('Chapter 3. Designing it')).toBe('designing-it');
		expect(headingSlug('1.2 Selection sort')).toBe('selection-sort');
	});

	it('keeps plain headings and strips markup', () => {
		expect(headingSlug('The `gcd` and $x$')).toBe('the-gcd-and-x');
	});
});

describe('renderTheory', () => {
	const steps = listTheorySteps();

	it('finds the sheet steps that have a theory.md', () => {
		expect(steps.length).toBeGreaterThan(0);
	});

	it.each(steps.map((step) => [step.step, step] as const))(
		'%s renders headings with ids and tabbed code',
		(_name, step) => {
			const page = renderTheory(step);
			expect(page.toc.length).toBeGreaterThan(0);
			expect(page.html).toContain('<div class="code-tabs">');
			for (const chapter of page.toc) expect(page.html).toContain(`id="${chapter.id}"`);
		},
		30_000
	);
});

describe('question theory anchors', () => {
	it.each(listTheorySteps().map((step) => [step.step, step] as const))(
		'%s: every question links to an existing heading',
		(_name, step) => {
			const html = renderTheory(step).html;
			const dir = step.file.replace(/theory\.md$/, '');
			const broken: string[] = [];
			for (const topic of readdirSync(dir, { withFileTypes: true })) {
				if (!topic.isDirectory()) continue;
				for (const question of readdirSync(join(dir, topic.name), { withFileTypes: true })) {
					if (!question.isDirectory()) continue;
					const readme = readFileSync(join(dir, topic.name, question.name, 'README.md'), 'utf8');
					const anchor = /^theory: (.+)$/m.exec(readme)?.[1];
					if (anchor && !html.includes(`id="${anchor}"`))
						broken.push(`${question.name}: ${anchor}`);
				}
			}
			expect(broken).toEqual([]);
		},
		30_000
	);
});

describe('question links', () => {
	it('turns "the problem *Title*" into a link to that sheet question', () => {
		const step = listTheorySteps().find((s) => s.step === 'dynamic-programming');
		if (!step) throw new Error('dynamic-programming theory missing');
		const html = renderTheory(step).html;
		expect(html).toContain('<a href="/ide/sheet-house-robber">House Robber</a>');
	}, 60_000);
});

describe('code fences', () => {
	const render = (markdown: string) => {
		const file = join(mkdtempSync(join(tmpdir(), 'theory-')), 'theory.md');
		writeFileSync(file, markdown);
		return renderTheory({ step: 'x', title: 'x', file }).html;
	};

	it('gives a code block its language as a class', () => {
		expect(render('# T\n\n```go\nx := 1\n```\n')).toContain('<code class="language-go">');
		expect(render('# T\n\n```c++\nint x;\n```\n')).toContain('<code class="language-c++">');
	});

	it('cannot be talked out of the class attribute by a hostile language', () => {
		const html = render('# T\n\n```x"onmouseover="alert(1)\nhi\n```\n');
		expect(html).not.toMatch(/onmouseover/);
		expect(html).toContain('<pre><code>');
	});

	it('escapes markup in code text', () => {
		const html = render('# T\n\n```text\na < b && <script>x()</script>\n```\n');
		expect(html).toContain('a &lt; b &amp;&amp; &lt;script&gt;x()&lt;/script&gt;');
		expect(html).not.toContain('<script>');
	});
});

describe('readSources', () => {
	const step = (meta: Record<string, unknown>) => ({ step: 'demo', title: 'Demo', file: '', meta });

	it('returns an empty list when meta.json has no sources', () => {
		expect(readSources(step({}))).toEqual([]);
	});

	it('keeps title, url and note', () => {
		expect(
			readSources(step({ sources: [{ title: ' A ', url: 'https://example.org/a', note: 'p. 3' }] }))
		).toEqual([{ title: 'A', url: 'https://example.org/a', note: 'p. 3' }]);
	});

	it.each([
		['not a list', { sources: 'x' }],
		['no title', { sources: [{ url: 'https://example.org' }] }],
		['http link', { sources: [{ title: 'A', url: 'http://example.org' }] }],
		['javascript link', { sources: [{ title: 'A', url: 'javascript:alert(1)' }] }],
		['no url', { sources: [{ title: 'A' }] }]
	])('rejects %s and names the step', (_label, meta) => {
		expect(() => readSources(step(meta))).toThrow(/demo/);
	});
});
